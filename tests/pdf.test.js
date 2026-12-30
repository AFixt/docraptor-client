const zlib = require('node:zlib');
const request = require('supertest');
const express = require('express');
const pdfRouter = require('../routes/pdf');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use('/pdf', pdfRouter);

const uuid = uuidv4();
const html = '<h1>Hello, DocRaptor!</h1>';

describe('PDF Routes', () => {
  it('should create and upload a PDF', async () => {
    const response = await request(app).post('/pdf').send({ html, uuid });

    expect(response.status).toBe(201);
    expect(response.text).toBe('PDF created and uploaded.');
  });

  it('should retrieve a PDF', async () => {
    const response = await request(app).get(`/pdf/${uuid}`);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');
  });

  it('should create a tagged PDF', async () => {
    const response = await request(app).get(`/pdf/${uuid}`).buffer(true);
    const pdf = response.body.toString('latin1');
    // The document catalog, which names the tag tree, sits in a compressed stream.
    const streams = [...pdf.matchAll(/stream\r?\n([\s\S]*?)endstream/g)].map(([, data]) => {
      try {
        // eslint-disable-next-line n/no-sync -- a test; blocking is fine here
        return zlib.inflateSync(Buffer.from(data, 'latin1')).toString('latin1');
      } catch {
        return data;
      }
    });

    expect([pdf, ...streams].join('\n')).toContain('/StructTreeRoot');
  });

  it('should check if a PDF exists', async () => {
    const response = await request(app).head(`/pdf/${uuid}`);

    expect(response.status).toBe(200);
  });

  it('should delete a PDF', async () => {
    const response = await request(app).delete(`/pdf/${uuid}`);

    expect(response.status).toBe(200);
    expect(response.text).toBe('PDF deleted');
  });
});
