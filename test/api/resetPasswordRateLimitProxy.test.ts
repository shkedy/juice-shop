/*
 * Copyright (c) 2014-2026 Bjoern Kimminich & the OWASP Juice Shop contributors.
 * SPDX-License-Identifier: MIT
 */

import { describe, it, before } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import type { Express } from 'express'
import { createTestApp } from './helpers/setup'

let app: Express

before(async () => {
  process.env.TRUST_PROXY = '1'
  const result = await createTestApp()
  app = result.app
}, { timeout: 60000 })

const resetPassword = async (forwardedFor: string) => await request(app)
  .post('/rest/user/reset-password')
  .set({ 'content-type': 'application/json', 'X-Forwarded-For': forwardedFor })
  .send({ email: 'morty@juice-sh.op', answer: 'wrong', new: 'abcde', repeat: 'abcde' })

void describe('/rest/user/reset-password rate limit behind one trusted proxy', () => {
  void it('POST reset password limits by the client IP the proxy appended, ignoring spoofed entries before it', async () => {
    for (let i = 1; i <= 100; i++) {
      const res = await resetPassword(`10.0.0.${i}, 203.0.113.7`)
      assert.notEqual(res.status, 429, `request ${i} should not be rate limited yet`)
    }
    const res = await resetPassword('10.0.1.1, 203.0.113.7')
    assert.equal(res.status, 429)
  })

  void it('POST reset password from a different client behind the proxy has its own limit', async () => {
    const res = await resetPassword('203.0.113.8')
    assert.notEqual(res.status, 429)
  })
})
