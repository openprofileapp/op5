import type { Request, Response } from 'express';

import { config } from '../../../../app.config.js';
import { wc } from '../../_common/instances.js';
import { assertApiSecret } from '../../_common/asserts/apiSecret.assert.js';

export const statusController = async (req: Request, res: Response) => {
    assertApiSecret(req);

    const stable = await wc.ping(`https://${config.rawDomains.stable.main}/health`);
    const nightly = await wc.ping(`https://${config.rawDomains.nightly.main}/health`);

    res.json({
        stable,
        nightly
    });
};
