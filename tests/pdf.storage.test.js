/**
 * The stored PDF must be the exact bytes DocRaptor returns (#80), and a failed
 * conversion must log only named, safe fields.
 *
 * No real service is called: the real axios client is pointed at a local HTTP
 * server, so its response decoding runs, and S3 is held in memory.
 */
const http = require('node:http');
const { Readable, Writable } = require('node:stream');

// Fake values, set before the router loads config, so no real key is ever used.
Object.assign(process.env, {
  NODE_ENV: 'test',
  DOCRAPTOR_API_KEY: 'fake-docraptor-key',
  AWS_ACCESS_KEY_ID: 'fake-access-key-id',
  AWS_SECRET_ACCESS_KEY: 'fake-secret-access-key',
  AWS_REGION: 'us-east-1',
  S3_BUCKET: 'fake-bucket',
});

const request = require('supertest');
const express = require('express');
const axios = require('axios');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const pdfRouter = require('../routes/pdf');
const logger = require('../logger');

const app = express();
app.use(express.json());
app.use('/pdf', pdfRouter);

// Every byte value, so any text decoding of the body changes it.
const pdfBytes = Buffer.concat([
  Buffer.from('%PDF-1.7\n'),
  Buffer.from(Array.from({ length: 256 }, (_, byte) => byte)),
  Buffer.from('\n%%EOF\n'),
]);

describe('POST /pdf storage', () => {
  const stored = new Map();
  let docraptor;
  let failure;
  let hang;
  let timeout;
  let url;
  let output = '';
  let interceptor;

  beforeAll(async () => {
    docraptor = http.createServer((req, res) => {
      req.resume();
      if (hang) {
        return;
      }
      if (failure) {
        res.writeHead(422, { 'Content-Type': 'application/xml' });
        res.end(failure);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      res.end(pdfBytes);
    });
    await new Promise(resolve => docraptor.listen(0, '127.0.0.1', resolve));
    interceptor = axios.interceptors.request.use(config => ({
      ...config,
      url,
      timeout,
      proxy: false,
    }));
    // Sees each record exactly as bunyan serializes it for stdout and the log file.
    logger.addStream({
      level: 'info',
      stream: new Writable({
        write(chunk, _encoding, done) {
          output += chunk;
          done();
        },
      }),
    });

    jest.spyOn(S3Client.prototype, 'send').mockImplementation(async command => {
      const { Key, Body } = command.input;
      if (command instanceof PutObjectCommand) {
        stored.set(Key, Body);
        return {};
      }
      return { Body: Readable.from([stored.get(Key)]) };
    });
  });

  beforeEach(() => {
    failure = null;
    hang = false;
    timeout = 0;
    url = `http://127.0.0.1:${docraptor.address().port}/docs`;
  });

  afterAll(async () => {
    axios.interceptors.request.eject(interceptor);
    jest.restoreAllMocks();
    await new Promise(resolve => docraptor.close(resolve));
  });

  it('stores the bytes DocRaptor returns, unchanged', async () => {
    const uuid = '0f8fad5b-d9cb-469f-a165-70867728950e';

    const created = await request(app).post('/pdf').send({ html: '<h1>Hi</h1>', uuid });
    expect(created.status).toBe(201);
    expect(stored.get(`${uuid}.pdf`)).toEqual(pdfBytes);

    const fetched = await request(app).get(`/pdf/${uuid}`).buffer(true);
    expect(fetched.status).toBe(200);
    expect(fetched.body).toEqual(pdfBytes);
  });

  const html = '<h1>Quarterly figures for the board</h1>';
  const uuid = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

  const bunyanFields = new Set(['name', 'hostname', 'pid', 'level', 'time', 'v']);

  // The whole record except bunyan's own fields, so an extra field fails the test.
  async function failedRecord() {
    output = '';
    const response = await request(app).post('/pdf').send({ html, uuid });
    expect(response.status).toBe(500);
    return Object.fromEntries(
      Object.entries(JSON.parse(output)).filter(([field]) => !bunyanFields.has(field)),
    );
  }

  it.each([
    ['a plain reason', '<error>Document content is invalid.</error>'],
    ['the submitted HTML', `<error>Bad input: ${html}</error>`],
    ['a short part of the HTML', '<error>Bad input: board</error>'],
    ['the API key', '<error>Unknown key fake-docraptor-key</error>'],
  ])('logs only named fields when DocRaptor replies with %s', async (_label, body) => {
    failure = body;

    expect(await failedRecord()).toEqual({
      uuid,
      status: 422,
      code: 'ERR_BAD_REQUEST',
      errorMessage: 'Request failed with status code 422',
      msg: 'Error creating PDF',
    });
  });

  it('logs only named fields for a timeout', async () => {
    hang = true;
    timeout = 200;

    expect(await failedRecord()).toEqual({
      uuid,
      code: 'ECONNABORTED',
      errorMessage: 'timeout of 200ms exceeded',
      msg: 'Error creating PDF',
    });
  });

  it('logs only named fields for a network error', async () => {
    // Port 1 on loopback has no listener.
    url = 'http://127.0.0.1:1/docs';

    expect(await failedRecord()).toEqual({
      uuid,
      code: 'ECONNREFUSED',
      errorMessage: 'connect ECONNREFUSED 127.0.0.1:1',
      msg: 'Error creating PDF',
    });
  });
});
