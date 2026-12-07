/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * First-party Analytics & Meta CAPI Bridge Route
 * Mirrors browser Meta Pixel events server-side with matching event_id
 * for reliable conversion attribution despite ad blockers & iOS ITP.
 */

import { Router, Request, Response } from 'express';
import { sendMetaCapiEvent } from '../services/metaCapi';

const router = Router();

const ALLOWED_CLIENT_EVENTS = new Set([
  'PageView',
  'ViewContent',
  'Search',
  'AddToCart',
  'AddToWishlist',
  'InitiateCheckout',
  'AddPaymentInfo',
  'Purchase',
  'Lead',
  'CompleteRegistration',
]);

router.post(['/meta-event', '/meta-event/'], async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const eventName = typeof body.eventName === 'string' ? body.eventName.trim() : '';

    if (!eventName || !ALLOWED_CLIENT_EVENTS.has(eventName)) {
      return res.status(400).json({ success: false, error: 'Invalid or unsupported eventName' });
    }

    const eventId = typeof body.eventId === 'string' ? body.eventId.trim().slice(0, 128) : undefined;
    const eventSourceUrl = typeof body.eventSourceUrl === 'string' ? body.eventSourceUrl.trim().slice(0, 1024) : undefined;
    const customData = body.customData && typeof body.customData === 'object' ? body.customData : undefined;
    const user = body.user && typeof body.user === 'object' ? body.user : undefined;

    // Fire asynchronously without holding up client UI
    void sendMetaCapiEvent({
      eventName,
      eventId,
      eventSourceUrl,
      customData,
      user: {
        email: user?.email,
        phone: user?.phone,
        firstName: user?.firstName,
        lastName: user?.lastName,
        fullName: user?.fullName,
        externalId: user?.externalId,
        fbp: body.fbp || user?.fbp,
        fbc: body.fbc || user?.fbc,
      },
      req,
    });

    return res.status(202).json({ success: true, queued: true });
  } catch (err: any) {
    return res.status(202).json({ success: true, queued: false });
  }
});

export default router;
