/**
 * The stored PDF must be the exact bytes DocRaptor returns (#80).
 *
 * No real service is called: the real axios client is pointed at a local HTTP
 * server, so its response decoding runs, and S3 is held in memory.
 */
const http = require('node:http');
const { Readable } = require('node:stream');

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
  let failure = null;
  let interceptor;

  beforeAll(async () => {
    docraptor = http.createServer((req, res) => {
      req.resume();
      if (failure) {
        res.writeHead(422, { 'Content-Type': 'application/xml' });
        res.end(failure);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      res.end(pdfBytes);
    });
    await new Promise(resolve => docraptor.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${docraptor.address().port}/docs`;
    interceptor = axios.interceptors.request.use(config => ({ ...config, url, proxy: false }));

    jest.spyOn(S3Client.prototype, 'send').mockImplementation(async command => {
      const { Key, Body } = command.input;
      if (command instanceof PutObjectCommand) {
        stored.set(Key, Body);
        return {};
      }
      return { Body: Readable.from([stored.get(Key)]) };
    });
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

  it('logs the DocRaptor reason as text when a conversion fails', async () => {
    failure = '<error>Document content is invalid.</error>';
    const logged = jest.spyOn(logger, 'error').mockImplementation(() => {});

    const response = await request(app)
      .post('/pdf')
      .send({ html: '<h1>Hi</h1>', uuid: '7c9e6679-7425-40de-944b-e07fc1f90ae7' });

    expect(response.status).toBe(500);
    expect(logged.mock.calls[0][1].response.data).toBe(failure);
  });
});
