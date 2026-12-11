/*
 * Copyright (c) 2014-2026 Bjoern Kimminich & the OWASP Juice Shop contributors.
 * SPDX-License-Identifier: MIT
 */

import { type Request, type Response } from 'express'

import * as security from '../lib/insecurity'

export function b2bOrder () {
  return ({ body }: Request, res: Response) => {
    // Order lines are data, never code: accept them only as JSON
    const orderLinesData = body.orderLinesData
    if (orderLinesData !== undefined && orderLinesData !== '') {
      if (typeof orderLinesData !== 'string') {
        return res.status(400).json({ error: 'orderLinesData must be a JSON string' })
      }
      try {
        JSON.parse(orderLinesData)
      } catch {
        return res.status(400).json({ error: 'orderLinesData must be valid JSON' })
      }
    }
    res.json({ cid: body.cid, orderNo: uniqueOrderNumber(), paymentDue: dateTwoWeeksFromNow() })
  }

  function uniqueOrderNumber () {
    return security.hash(`${(new Date()).toString()}_B2B`)
  }

  function dateTwoWeeksFromNow () {
    return new Date(new Date().getTime() + (14 * 24 * 60 * 60 * 1000)).toISOString()
  }
}
