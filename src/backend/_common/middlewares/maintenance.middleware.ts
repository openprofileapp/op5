import type { Request, Response, NextFunction } from 'express';

import { config } from '../../../../app.config.js';
import { i18n } from '../instances.js';

function normalizeHost(value?: string | string[] | null): string {
    const raw = Array.isArray(value) ? value[0] : value || '';
    return raw
        .split(',')[0]
        .trim()
        .replace(/^https?:\/\//i, '')
        .split('/')[0]
        .split(':')[0]
        .toLowerCase();
}

function getEffectiveHost(req: Request): string {
    const forwardedHost = req.headers['x-forwarded-host'];
    return (
        normalizeHost(forwardedHost) ||
        normalizeHost(req.headers.host) ||
        normalizeHost(req.hostname)
    );
}

export const maintenanceMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const host = getEffectiveHost(req);

    const clientSidedServers = new Set(
        [
            config.domains.main,
            config.domains.studio,
            config.domains.shortlink,
        ]
            .map(normalizeHost)
            .filter(Boolean)
    );

    const ignoreServers = new Set(
        [
            config.domains.cdn,
            config.domains.auth,
            config.domains.support,
        ]
            .map(normalizeHost)
            .filter(Boolean)
    );

    if (clientSidedServers.has(host) || ignoreServers.has(host)) {
        return next();
    }

    if (config.maintenance.isEnabled && !config.maintenance.allowBypass) {
        return res.status(503).send(i18n.t('maintenance.reason'));
    }

    return next();
};
