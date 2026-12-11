/*
 * Copyright (c) 2014-2026 Bjoern Kimminich & the OWASP Juice Shop contributors.
 * SPDX-License-Identifier: MIT
 */

import { describe, it, before } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import type { Express } from 'express'
import * as security from '../../lib/insecurity'
import { createTestApp } from './helpers/setup'

let app: Express
const authHeader = { Authorization: 'Bearer ' + security.authorize(), 'content-type': 'application/json' }

before(async () => {
  const result = await createTestApp()
  app = result.app
}, { timeout: 60000 })

void describe('/b2b/v2/orders', () => {
  void it('POST endless loop in "orderLinesData" is rejected without being executed', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        orderLinesData: '(function dos() { while(true); })()'
      })

    assert.equal(res.status, 400)
    assert.ok(!res.text.includes('Infinite loop detected'))
  })

  void it('POST busy spinning regex in "orderLinesData" is rejected immediately', async () => {
    const start = Date.now()
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        orderLinesData: '/((a+)+)b/.test("aaaaaaaaaaaaaaaaaaaaaaaaaaaaa")'
      })

    assert.equal(res.status, 400)
    assert.ok(Date.now() - start < 1000, 'request must not be held up by evaluating the payload')
  })

  void it('POST sandbox breakout in "orderLinesData" is rejected without being executed', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        orderLinesData: 'this.constructor.constructor("return process")().exit()'
      })

    assert.equal(res.status, 400)
  })

  void it('POST JavaScript expression in "orderLinesData" is not evaluated', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        orderLinesData: '1+1'
      })

    assert.equal(res.status, 400)
  })

  void it('POST non-string "orderLinesData" is rejected', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        orderLinesData: { productId: 8, quantity: 500 }
      })

    assert.equal(res.status, 400)
  })

  void it('POST new B2B order with JSON "orderLinesData" is accepted', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        cid: 'JS0815DE',
        orderLinesData: '[{"productId": 8, "quantity": 500, "customerReference": "PO0000001"}]'
      })

    assert.equal(res.status, 200)
    assert.equal(res.body.cid, 'JS0815DE')
    assert.equal(typeof res.body.orderNo, 'string')
    assert.equal(typeof res.body.paymentDue, 'string')
  })

  void it('POST new B2B order is forbidden without authorization token', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .send({})

    assert.equal(res.status, 401)
  })

  void it('POST new B2B order accepts arbitrary valid JSON', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        foo: 'bar',
        test: 42
      })

    assert.equal(res.status, 200)
    assert.ok(res.headers['content-type']?.includes('application/json'))
    if (res.body.cid !== undefined) assert.equal(typeof res.body.cid, 'string')
    assert.equal(typeof res.body.orderNo, 'string')
    assert.equal(typeof res.body.paymentDue, 'string')
  })

  void it('POST new B2B order has passed "cid" in response', async () => {
    const res = await request(app)
      .post('/b2b/v2/orders')
      .set(authHeader)
      .send({
        cid: 'test'
      })

    assert.equal(res.status, 200)
    assert.equal(res.body.cid, 'test')
  })
})
