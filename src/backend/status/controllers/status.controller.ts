import type { Request, Response } from 'express';

import { config } from '../../../../app.config.js';
import { wc } from '../../_common/instances.js';
import { assertApiSecret } from '../../_common/asserts/apiSecret.assert.js';

export const statusController = async (req: Request, res: Response) => {
    assertApiSecret(req);

    const stable = await wc.ping(`${config.useCustomDomain ? "https://" : "http://"}${config.rawDomains.stable.main}/health`);
    const nightly = await wc.ping(`${config.useCustomDomain ? "https://" : "http://"}${config.rawDomains.nightly.main}/health`);

    return res.json({
        stable,
        nightly
    });
};
