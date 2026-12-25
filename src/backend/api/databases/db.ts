import path from "path";

import { Database, Logger } from "kage-library";

import { config } from "../../../../app.config.js";

const log = new Logger({
    path: `${path.relative(config.folders.root, config.folders.logs).replace(/\\/g, "/")}/api`,
    useNerdFonts: config.useNerdFonts,
    saveAllToFile: config.debug.logger.api
});

const paths = {
    audits: `${config.folders.data}/databases/audits.sqlite`,
    metadata: `${config.folders.data}/databases/metadata.sqlite`,
    characters: `${config.folders.data}/databases/characters.sqlite`,
    users: `${config.folders.data}/databases/users.sqlite`,
    badges: `${config.folders.data}/databases/badges.sqlite`,
    awards: `${config.folders.data}/databases/awards.sqlite`,
    invites: `${config.folders.data}/databases/invites.sqlite`,
    collections: `${config.folders.data}/databases/collections.sqlite`,
    links: `${config.folders.data}/databases/links.sqlite`,
    pins: `${config.folders.data}/databases/pins.sqlite`,
    interactions: `${config.folders.data}/databases/interactions.sqlite`,
    media: `${config.folders.data}/databases/media.sqlite`,
    notifications: `${config.folders.data}/databases/notifications.sqlite`,
    advertisements: `${config.folders.data}/databases/advertisements.sqlite`,
    templates: `${config.folders.data}/databases/templates.sqlite`,
    blocks: `${config.folders.data}/databases/blocks.sqlite`,
    articles: `${config.folders.data}/databases/articles.sqlite`,
    changelogs: `${config.folders.data}/databases/changelogs.sqlite`,
    reports: `${config.folders.data}/databases/reports.sqlite`,
    moderation: `${config.folders.data}/databases/moderation.sqlite`
}

export const db = {
    audits: new Database(paths.audits),
    metadata: new Database(paths.metadata),
    characters: new Database(paths.characters),
    users: new Database(paths.users),
    badges: new Database(paths.badges),
    awards: new Database(paths.awards),
    invites: new Database(paths.invites),
    collections: new Database(paths.collections),
    links: new Database(paths.links),
    pins: new Database(paths.pins),
    interactions: new Database(paths.interactions),
    media: new Database(paths.media),
    notifications: new Database(paths.notifications),
    advertisements: new Database(paths.advertisements),
    templates: new Database(paths.templates),
    blocks: new Database(paths.blocks),
    articles: new Database(paths.articles),
    changelogs: new Database(paths.changelogs),
    reports: new Database(paths.reports),
    moderation: new Database(paths.moderation)
};

db.audits.transaction(q => {
    if (!q("SELECT * FROM authentications LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/security/authentications.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM cors LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/security/cors.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM rateLimits LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/security/rateLimits.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM blocks LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/blocks.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM chats LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/chats.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM follows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/follows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM friends LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/friends.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM hides LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/hides.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM hiddenCollaborations LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/hiddenCollaborations.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM likes LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/likes.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM reads LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/reads.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM restricts LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/restricts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM shares LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/shares.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM views LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/views.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM algorithm LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/audits/algorithm.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.characters.transaction(q => {
    if (!q("SELECT * FROM published LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/published/published.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM drafts LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/drafts/drafts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_categories LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/published/published_categories.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_categories LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/drafts/draft_categories.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_blocks LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/published/published_blocks.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_blocks LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/drafts/draft_blocks.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_rows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/published/published_rows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_rows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/drafts/draft_rows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_fields LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/published/published_fields.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_fields LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/drafts/draft_fields.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_values LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/published/published_values.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_values LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/drafts/draft_values.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM history LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/characters/drafts/history.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.media.transaction(q => {
    if (!q("SELECT * FROM published_overview LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/media/overview/published.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_overview LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/media/overview/drafts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_content LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/media/content/published.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_content LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/media/content/drafts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM history_content LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/media/content/history.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.users.transaction(q => {
    if (!q("SELECT * FROM users LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/users/users.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM permissions LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/users/permissions.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM interests LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/users/interests.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM usernames LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/users/usernames.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM webpush LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/users/webpush.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.badges.transaction(q => {
    if (!q("SELECT * FROM badges LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/badges.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.awards.transaction(q => {
    if (!q("SELECT * FROM awards LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/awards.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.invites.transaction(q => {
    if (!q("SELECT * FROM codes LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/invites/codes.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM uses LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/invites/uses.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.collections.transaction(q => {
    if (!q("SELECT * FROM collections LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/collections/collections.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM items LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/collections/items.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.links.transaction(q => {
    if (!q("SELECT * FROM links LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/links.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.pins.transaction(q => {
    if (!q("SELECT * FROM pins LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/pins.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.interactions.transaction(q => {
    if (!q("SELECT * FROM blocks LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/blocks.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
    
    if (!q("SELECT * FROM chats LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/chats.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM dismisses LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/dismisses.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM follows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/follows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM friends LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/friends.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM hides LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/hides.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM hiddenCollaborations LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/hiddenCollaborations.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM likes LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/likes.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM reads LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/reads.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM restricts LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/restricts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM shares LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/shares.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM views LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/interactions/views.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.notifications.transaction(q => {
    if (!q("SELECT * FROM inbox LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/notifications/inbox.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM subscriptions LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/notifications/subscriptions.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM mutes LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/notifications/mutes.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.advertisements.transaction(q => {
    if (!q("SELECT * FROM pool LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/advertisements/pool.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM views LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/advertisements/views.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM clicks LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/advertisements/clicks.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.blocks.transaction(q => {
    if (!q("SELECT * FROM drafts LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/blocks/drafts/drafts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_rows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/blocks/drafts/draft_rows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_fields LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/blocks/drafts/draft_fields.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q(`SELECT * FROM draft_values LIMIT 1`).success) { 
        const result = q(`${config.folders.sql.api}/blocks/drafts/draft_values.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/blocks/published/published.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_rows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/blocks/published/published_rows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_fields LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/blocks/published/published_fields.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q(`SELECT * FROM published_values LIMIT 1`).success) { 
        const result = q(`${config.folders.sql.api}/blocks/published/published_values.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.templates.transaction(q => {
    if (!q("SELECT * FROM published LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/published/published.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM drafts LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/drafts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_categories LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/published/published_categories.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_categories LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/draft_categories.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_blocks LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/published/published_blocks.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_blocks LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/draft_blocks.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_rows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/published/published_rows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_rows LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/draft_rows.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_fields LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/published/published_fields.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_fields LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/draft_fields.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_values LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/published/published_values.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_values LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/draft_values.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q(`SELECT * FROM history LIMIT 1`).success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/history.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published_datasets LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/published/published_datasets.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM draft_datasets LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/templates/drafts/draft_datasets.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.articles.transaction(q => {
    if (!q("SELECT * FROM views LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/articles/views.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM votes LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/articles/votes.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM feedback LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/articles/feedback.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.changelogs.transaction(q => {
    if (!q("SELECT * FROM drafts LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/changelogs/drafts.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM published LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/changelogs/published.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.reports.transaction(q => {
    if (!q("SELECT * FROM content LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/reports/content.sql`);
        if (!result.success) log.db.error(result.error).save();
    };

    if (!q("SELECT * FROM bugs LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/reports/bugs.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.moderation.transaction(q => {
    if (!q("SELECT * FROM cases LIMIT 1").success) { 
        const result = q(`${config.folders.sql.api}/moderation/cases.sql`);
        if (!result.success) log.db.error(result.error).save();
    };
});

db.characters.query(`ATTACH DATABASE '${paths.users}' AS users`);
db.characters.query(`ATTACH DATABASE '${paths.badges}' AS badges`);
db.characters.query(`ATTACH DATABASE '${paths.interactions}' AS interactions`);
db.characters.query(`ATTACH DATABASE '${paths.media}' AS media`);
db.characters.query(`ATTACH DATABASE '${paths.collections}' AS collections`);
db.characters.query(`ATTACH DATABASE '${paths.notifications}' AS notifications`);
db.characters.query(`ATTACH DATABASE '${paths.links}' AS links`);
db.characters.query(`ATTACH DATABASE '${paths.changelogs}' AS changelogs`);

db.users.query(`ATTACH DATABASE '${paths.badges}' AS badges`);
db.users.query(`ATTACH DATABASE '${paths.awards}' AS awards`);
db.users.query(`ATTACH DATABASE '${paths.interactions}' AS interactions`);
db.users.query(`ATTACH DATABASE '${paths.collections}' AS collections`);
db.users.query(`ATTACH DATABASE '${paths.notifications}' AS notifications`);
db.users.query(`ATTACH DATABASE '${paths.links}' AS links`);

db.collections.query(`ATTACH DATABASE '${paths.users}' AS users`);
db.collections.query(`ATTACH DATABASE '${paths.badges}' AS badges`);
db.collections.query(`ATTACH DATABASE '${paths.interactions}' AS interactions`);
db.collections.query(`ATTACH DATABASE '${paths.notifications}' AS notifications`);

db.templates.query(`ATTACH DATABASE '${paths.media}' AS media`);
db.blocks.query(`ATTACH DATABASE '${paths.media}' AS media`);

db.invites.query(`ATTACH DATABASE '${paths.badges}' AS badges`);
db.invites.query(`ATTACH DATABASE '${paths.users}' AS users`);

db.notifications.query(`ATTACH DATABASE '${paths.users}' AS users`);
db.notifications.query(`ATTACH DATABASE '${paths.characters}' AS characters`);
db.notifications.query(`ATTACH DATABASE '${paths.collections}' AS collections`);

// Migration (old databases)
export const mdb = {
    profiles: new Database("data/databases/migration/profiles.db"),
    accounts: new Database("data/databases/migration/accounts.db"),
    partners: new Database("data/databases/migration/partners.db"),
    interactions: new Database("data/databases/migration/interactions.db"),
    moderation: new Database("data/databases/migration/moderation.db")
};

async function waitForMDB() {
    const check = () => {
        if (
            mdb?.profiles &&
            mdb?.accounts &&
            mdb?.partners &&
            mdb?.interactions
        ) {
            // Import preload files here
            import("./preload/templates/datasets.db.preload.js");
            import("./preload/templates/templates.db.preload.js");
            import("./preload/blocks/blocks.db.preload.js");
            import("./preload/blocks/rows.db.preload.js");
            import("./preload/blocks/fields.db.preload.js");
            import("./preload/blocks/values.db.preload.js");

            // Import migration files here
            import("./migration/audits/follows.db.migration.js");
            import("./migration/audits/friends.db.migration.js");
            import("./migration/audits/hides.db.migration.js");
            import("./migration/audits/likes.db.migration.js");
            import("./migration/audits/views.db.migration.js");

            import("./migration/users/users.db.migration.js");
            import("./migration/users/interests.db.migration.js");
            import("./migration/users/usernames.db.migration.js");
            import("./migration/users/webpush.db.migration.js");

            import("./migration/characters/drafts.db.migration.js");
            import("./migration/characters/categories/drafts.db.migration.js");
            import("./migration/characters/fields/drafts.db.migration.js");
            import("./migration/characters/values/drafts.db.migration.js");
            import("./migration/characters/values/history.db.migration.js");
            
            import("./migration/characters/published.db.migration.js");
            import("./migration/characters/categories/published.db.migration.js");
            import("./migration/characters/fields/published.db.migration.js");
            import("./migration/characters/values/published.db.migration.js");

            import("./migration/notifications/inbox.db.migration.js");
            import("./migration/notifications/subscriptions.db.migration.js");

            import("./migration/badges.db.migration.js");
            import("./migration/awards.db.migration.js");
            import("./migration/links.db.migration.js");
            import("./migration/media/published.db.migration.js");
            import("./migration/media/drafts.db.migration.js");
            import("./migration/invites/codes.db.migration.js");
            import("./migration/invites/uses.db.migration.js");

            import("./migration/interactions/follows.db.migration.js");
            import("./migration/interactions/friends.db.migration.js");
            import("./migration/interactions/hides.db.migration.js");
            import("./migration/interactions/likes.db.migration.js");
            import("./migration/interactions/reads.db.migration.js");
            import("./migration/interactions/views.db.migration.js");
            import("./migration/interactions/favorites.db.migration.js");

            import("./migration/reports/bugs.db.migration.js");
        ;
        }

        setTimeout(check, 10);
    };

    check();
}

if (config.doMigration51) (async () => {
    const url = `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/`;
    while (true) {
        // eslint-disable-next-line no-empty
        try { await fetch(url, { method: "HEAD" }); break; } catch {}
        await new Promise(r => setTimeout(r, 1000));
    }
    waitForMDB();
})();
