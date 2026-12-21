import { DateTime } from "luxon";

import { config } from "../../../../app.config.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import { GetPublishedCharacterItemType, GetPublishedCharacterType } from "../../../_common/types/characters/character.type.js";
import { GetFromType } from "../../../_common/types/getFrom.type.js";
import { SortByType } from "../../../_common/types/sortBy.type.js";
import { parseJson } from "../../_common/helpers/parseJson.js";
import { db } from "../databases/db.js";
import getInterestsService from "./getInterests.service.js";
import { InteractionNameType } from "../../../_common/types/interaction.type.js";
import AssetPermissionsService from "./assetPermissions.service.js";
import getUsersService from "./getUsers.service.js";

type Props = {
    id?: string;
    ownerId?: string;
    query?: string;
    tag?: string;
    sortBy?: SortByType;
    offset?: number;
    limit?: number;
    getAs?: string;
    getFrom?: GetFromType;
    delegatedAccounts?: string[];
    includeInteractionItems?: boolean;
    includeMedia?: boolean;
    includeChangelogs?: boolean;
    internalPermissionsBypass?: boolean;
    isAdult?: boolean;
    allowPersonalizedFeed?: boolean;
};

export default function getPublishedCharactersService({
    id,
    ownerId,
    query,
    tag,
    sortBy,
    offset = 0,
    limit = config.limits.assetsPerPage,
    getAs,
    getFrom,
    delegatedAccounts,
    includeInteractionItems = false,
    includeMedia = false,
    includeChangelogs = false,
    internalPermissionsBypass = false,
    isAdult = false,
    allowPersonalizedFeed = false
}: Props): GetPublishedCharacterType {
    let interests;

    if (getAs && !getAs.includes(".") && !getAs.includes(":")) {
        if (allowPersonalizedFeed) {
            interests = getInterestsService(getAs);
        }
    }

    if (isAdult && getAs) {
        const activeUser = getUsersService({
            idOrUsername: getAs,
            getAs,
            isAdult: true
        });

        if (activeUser.items[0]?.hideMatureContent) {
            isAdult = false;
        }
    }

    const userInterestArray = interests?.items || [];

    const idClause = id
        ? "AND (published.id = ? OR published.slug = ?)"
        : "";

    const idParams = id
        ? [id, id]
        : [];

    const blockClause = !internalPermissionsBypass && getAs
        ? `AND NOT EXISTS (
            SELECT 1
            FROM interactions.blocks b
            WHERE
                (b.source = ? AND b.target = users.id)
                OR
                (b.source = users.id AND b.target = ?)
        )`
        : "";

    const blockParams = !internalPermissionsBypass && getAs ? [getAs, getAs] : [];

    const ownerIdClause = ownerId ? "AND published.ownerId = ?" : "";
    const ownerIdParams = ownerId ? [ownerId] : [];

    const matureClause = internalPermissionsBypass || isAdult
        ? ""
        : "AND (published.isMature IS NULL OR published.isMature = 0)";

    const hideWhereClause = internalPermissionsBypass ? "" : "AND hides.source IS NULL";

    const verifiedClause = sortBy === "verified" ? "AND verifiedBadges.id IS NOT NULL" : "";

    const recentClause = sortBy === "recent" ? "AND published.updatedDate >= ?" : "";
    const recentParams = sortBy === "recent" ? [DateTime.now().minus({ days: 30 }).toISO()] : [];

    const trendingParams = sortBy === "trending"
        ? Array(5).fill(DateTime.now().minus({ hours: 24 }).toISO())
        : [];

    const trendingJoin = sortBy === "trending" ? `
        LEFT JOIN (
            SELECT target, COUNT(*) AS recentActivityCount
            FROM (
                SELECT target, date FROM interactions.views
                UNION ALL
                SELECT target, date FROM interactions.shares
                UNION ALL
                SELECT target, date FROM interactions.reads
                UNION ALL
                SELECT target, date FROM interactions.likes
                UNION ALL
                SELECT target, date FROM interactions.follows
            ) recent_interactions
            WHERE date >= ? OR date >= ? OR date >= ? OR date >= ? OR date >= ?
            GROUP BY target
        ) trendingStats ON trendingStats.target = published.id
    ` : "";

    const trendingWhereClause = sortBy === "trending" ? "AND trendingStats.target IS NOT NULL" : "";

    const isHomePage = Boolean(getAs && getFrom === "home");

    const homeClause = isHomePage && sortBy !== "recent"
        ? `AND NOT EXISTS (
            SELECT 1 FROM interactions.dismisses WHERE target = published.id AND source = ?
            UNION ALL
            SELECT 1 FROM interactions.likes WHERE target = published.id AND source = ?
            UNION ALL
            SELECT 1 FROM interactions.reads WHERE target = published.id AND source = ?
            UNION ALL
            SELECT 1 FROM interactions.follows WHERE (target = published.id OR target = published.ownerId) AND source = ?
        )`
        : "";

    const homeParams = isHomePage && sortBy !== "recent"
        ? [...Array(4).fill(getAs)]
        : [];

    const homeRecentClause = isHomePage && sortBy === "recent"
        ? `AND EXISTS (
            SELECT 1 FROM interactions.follows
            WHERE target = published.id AND source = ?
        )
        AND NOT EXISTS (
            SELECT 1 FROM interactions.dismisses
            WHERE target = published.id
                AND source = ?
                AND date > published.updatedDate
        )
        AND NOT EXISTS (
            SELECT 1 FROM interactions.views
            WHERE target = published.id
                AND source = ?
                AND date > published.updatedDate
        )`
        : "";

    const homeRecentParams = isHomePage && sortBy === "recent"
        ? [...Array(3).fill(getAs)]
        : [];

    const trimmedQuery = query?.trim();
    const queryTerm = `%${trimmedQuery}%`;

    const queryClause = trimmedQuery
        ? `AND (
            published.id LIKE ?
            OR published.ownerId LIKE ?
            OR published.displayName LIKE ?
            OR published.about LIKE ?
            OR published.slug LIKE ?
            OR published.tags LIKE ?
            OR users.displayName LIKE ?
            OR usernames.username LIKE ?
        )`
        : "";

    const queryParams = trimmedQuery
        ? [...Array(8).fill(queryTerm)]
        : [];

    const trimmedTag = tag?.trim();

    const tagClause = trimmedTag ? "AND published.tags LIKE ?" : "";
    const tagParams = trimmedTag ? [`%"${trimmedTag}"%`] : [];

    let formattedSortBy: string;

    switch (sortBy) {
        case "trending":
            formattedSortBy = "trendingStats.recentActivityCount DESC, published.algorithmScore DESC";
            break;
        case "popularAsc":
            formattedSortBy = "published.algorithmScore ASC";
            break;
        case "recent":
            formattedSortBy = "published.updatedDate DESC";
            break;
        case "newest":
            formattedSortBy = "published.createdDate DESC";
            break;
        case "oldest":
            formattedSortBy = "published.createdDate ASC";
            break;
        case "nameAsc":
            formattedSortBy = "published.displayName ASC";
            break;
        case "nameDesc":
            formattedSortBy = "published.displayName DESC";
            break;
        default:
            formattedSortBy = "published.algorithmScore DESC";
    }

    const includeInterests =
        (
            sortBy === "recommended" ||
            sortBy === "limited" ||
            sortBy === "verified"
        )
        && userInterestArray.length > 0;

    const orderClause = includeInterests
        ? `(${userInterestArray.map(
                () => "(CASE WHEN published.tags LIKE ? THEN ? ELSE 0 END)"
            ).join(" + ")}) DESC, ${formattedSortBy}`
        : formattedSortBy;

    const orderParams = includeInterests
        ? userInterestArray.flatMap(item => [
            `%${item.tag}%`,
            item.algorithmScore
        ])
        : [];

    const hasDelegatedAccounts = Array.isArray(delegatedAccounts) && delegatedAccounts.length > 0;
    const visibilityParams: (string | number | undefined)[] = [];
    let visibilityCondition = "1 = 1";

    if (!internalPermissionsBypass) {
        if (sortBy === "limited") {
            visibilityCondition = `(
                published.visibility NOT IN ('public', 'private', 'registered') AND (
                    (published.visibility = 'followers' AND follows.source IS NOT NULL) OR
                    (published.visibility = 'friends' AND friendsOut.source IS NOT NULL AND friendsIn.source IS NOT NULL)
                )
            )`;
        } else {
            let hasDirectViewPermission = false;

            if (getAs && id) {
                hasDirectViewPermission = AssetPermissionsService.can(getAs, "VIEW", id);
            }

            const isUnlistedAllowed = getFrom === "profile";

            visibilityCondition = `(
                published.visibility = 'public' OR
                (published.visibility = 'registered' AND ? = 1) OR
                (published.visibility = 'followers' AND follows.source IS NOT NULL) OR
                (
                    published.visibility = 'friends' AND
                    friendsOut.source IS NOT NULL AND
                    friendsIn.source IS NOT NULL
                ) OR
                (
                    published.visibility = 'unlisted' AND
                    (${isUnlistedAllowed ? "1 = 1" : "published.ownerId = ?"})
                ) OR
                (
                    published.visibility IN ('private', 'hidden') AND
                    (
                        published.ownerId = ? OR
                        ${hasDirectViewPermission ? "1 = 1" : "1 = 0"} OR
                        ${
                            hasDelegatedAccounts
                                ? `published.ownerId IN (${delegatedAccounts!.map(() => "?").join(",")})`
                                : "1 = 0"
                        }
                    )
                )
            )`;

            visibilityParams.push(
                getAs && !getAs.includes(".") && !getAs.includes(":") ? 1 : 0
            );

            if (!isUnlistedAllowed) {
                visibilityParams.push(getAs);
            }

            visibilityParams.push(getAs);

            if (hasDelegatedAccounts) {
                visibilityParams.push(...delegatedAccounts!);
            }
        }
    }

    const readVisibilityParams: (string | number | undefined)[] = [];
    let readVisibilityCondition = "1 = 1";

    if (!internalPermissionsBypass) {
        let hasDirectReadPermission = false;

        if (getAs && id) {
            hasDirectReadPermission = AssetPermissionsService.can(getAs, "READ", id);
        }

        const isReadUnlistedAllowed = getFrom === "profile";

        readVisibilityCondition = `(
            published.ownerId = ? OR
            (published.readVisibility = 'public') OR
            (published.readVisibility = 'registered' AND ? = 1) OR
            (published.readVisibility = 'followers' AND follows.source IS NOT NULL) OR
            (published.readVisibility = 'friends' AND friendsOut.source IS NOT NULL AND friendsIn.source IS NOT NULL) OR
            (published.readVisibility = 'unlisted' AND (${isReadUnlistedAllowed ? "1 = 1" : "published.ownerId = ?"})) OR
            (
                published.readVisibility = 'private' AND
                (
                    ${hasDirectReadPermission ? "1 = 1" : "1 = 0"} OR
                    ${hasDelegatedAccounts ? "published.ownerId IN (" + delegatedAccounts!.map(() => "?").join(",") + ")" : "1 = 0"}
                )
            )
        )`;

        readVisibilityParams.push(getAs);

        readVisibilityParams.push(
            getAs && !getAs.includes(".") && !getAs.includes(":") ? 1 : 0
        );

        if (!isReadUnlistedAllowed) {
            readVisibilityParams.push(getAs);
        }

        if (hasDelegatedAccounts) {
            readVisibilityParams.push(...delegatedAccounts!);
        }
    }

    const interactionTables: InteractionNameType[] = [
        "follows",
        "likes",
        "reads",
        "shares",
        "views"
    ];

    const interactionParams: (string | undefined)[] = [];

    const buildInteractionField = (table: string) => {
        interactionParams.push(getAs, getAs, getAs, getAs);

        const items = includeInteractionItems
            ? `'items', COALESCE((SELECT json_group_array(json_object('source', source, 'target', target, 'date', date)) FROM interactions.${table} WHERE target = published.id), json('[]')),`
            : "";

        return `
            '${table}', json_object(
                ${items}
                'count', (SELECT COUNT(*) FROM interactions.${table} WHERE target = published.id),
                'hasInteracted', CASE WHEN ? IS NOT NULL AND EXISTS (SELECT 1 FROM interactions.${table} WHERE target = published.id AND source = ?) THEN json('true') ELSE json('false') END,
                'latestDate', CASE WHEN ? IS NOT NULL THEN (SELECT MAX(date) FROM interactions.${table} WHERE target = published.id AND source = ?) ELSE NULL END
            )
        `;
    };

    const interactionFieldsSql = interactionTables.map(buildInteractionField).join(",");

    const checkCollectionClause = getAs
        ? `EXISTS (
            SELECT 1
            FROM collections.items
            JOIN collections.collections
                ON collections.collections.id = collections.items.collectionId
            WHERE collections.collections.ownerId = ?
                AND collections.items.assetId = published.id
        ) AS isCharacterInAnyCollections,`
        : "";

    const checkCollectionParams = getAs ? [getAs] : [];

    const mediaSelectSql = includeMedia
        ? `
            COALESCE(
                (
                    SELECT json_group_array(
                        json_object(
                            'url', m.url,
                            'description', m.description,
                            'credit', m.credit,
                            'position', m.position,
                            'visibility', m.visibility,
                            'addedBy', m.addedBy,
                            'date', m.date
                        )
                    )
                    FROM (
                        SELECT *
                        FROM media.published_overview
                        WHERE assetId = published.id
                        ORDER BY position ASC
                    ) m
                ),
                json('[]')
            ) AS media
        `
        : "NULL AS media";

    const changelogsSelectSql = includeChangelogs
        ? `
            COALESCE(
                (
                    SELECT json_group_array(
                        json_object(
                            'text', m.text,
                            'addedBy', m.addedBy,
                            'date', m.date
                        )
                    )
                    FROM (
                        SELECT *
                        FROM changelogs.published
                        WHERE assetId = published.id
                        ORDER BY date DESC
                    ) m
                ),
                json('[]')
            ) AS changelogs
        `
        : "NULL AS changelogs";

    const notificationsParams: (string | undefined)[] = [];

    const notificationsSelectSql = `
        json_object(
            'mute', (
                SELECT json_object(
                    'duration', nm.duration,
                    'isIndefinite', CASE WHEN nm.isIndefinite = 1 THEN json('true') ELSE json('false') END,
                    'date', nm.date
                )
                FROM notifications.mutes nm
                WHERE nm.target = published.id AND nm.source = ?
                LIMIT 1
            ),
            'subscriptions', (
                SELECT json_object(
                    'isSubscribedToContent', CASE WHEN ns.isSubscribedToContent = 1 THEN json('true') ELSE json('false') END,
                    'isSubscribedToCollaborationChanges', CASE WHEN ns.isSubscribedToCollaborationChanges = 1 THEN json('true') ELSE json('false') END,
                    'isSubscribedToNewComments', CASE WHEN ns.isSubscribedToNewComments = 1 THEN json('true') ELSE json('false') END,
                    'isSubscribedToNewInteractions', CASE WHEN ns.isSubscribedToNewInteractions = 1 THEN json('true') ELSE json('false') END,
                    'isSubscribedToNewMessages', CASE WHEN ns.isSubscribedToNewMessages = 1 THEN json('true') ELSE json('false') END
                )
                FROM notifications.subscriptions ns
                WHERE ns.target = published.id AND ns.source = ?
                LIMIT 1
            )
        ) AS notifications
    `;

    notificationsParams.push(getAs, getAs);

    const joinParams = [...Array(4).fill(getAs)];

    const result = db.characters.query(
        `
            SELECT
                published.*,
                CASE WHEN ${readVisibilityCondition} AND EXISTS (
                    SELECT 1 FROM published_values
                    WHERE assetId = published.id
                ) THEN 1 ELSE 0 END AS isReadable,
                ${checkCollectionClause}
                json_object(
                    'id', users.id,
                    'username', usernames.username,
                    'displayName', users.displayName,
                    'type', users.type,
                    'badges', COALESCE(
                        (
                            SELECT json_group_array(
                                json_object(
                                    'type', ob.type,
                                    'comment', ob.comment,
                                    'visibility', ob.visibility,
                                    'date', ob.date
                                )
                            )
                            FROM badges.badges ob
                            WHERE ob.id = users.id
                        ),
                        json('[]')
                    )
                ) AS owner,
                COALESCE(
                    (
                        SELECT json_group_array(
                            json_object(
                                'type', b.type,
                                'comment', b.comment,
                                'visibility', b.visibility,
                                'date', b.date
                            )
                        )
                        FROM badges.badges b
                        WHERE b.id = published.id
                    ),
                    json('[]')
                ) AS badges,
                json_object(
                    ${interactionFieldsSql}
                ) AS interactions,
                ${mediaSelectSql},
                ${changelogsSelectSql},
                ${notificationsSelectSql}
            FROM main.published
            LEFT JOIN users.users
                ON users.id = published.ownerId
            LEFT JOIN users.usernames
                ON usernames.userId = users.id
                AND usernames.isPrimary = 1
            LEFT JOIN badges.badges verifiedBadges
                ON verifiedBadges.id = users.id
                AND verifiedBadges.type = 'VERIFIED'
            LEFT JOIN interactions.hides
                ON hides.target = published.id
                AND hides.source = ?
            LEFT JOIN interactions.follows
                ON follows.target = published.ownerId
                AND follows.source = ?
            LEFT JOIN interactions.friends friendsOut
                ON friendsOut.source = ?
                AND friendsOut.target = published.ownerId
            LEFT JOIN interactions.friends friendsIn
                ON friendsIn.source = published.ownerId
                AND friendsIn.target = ?
            ${trendingJoin}
            WHERE 1 = 1
                ${hideWhereClause}
                ${blockClause}
                AND ${visibilityCondition}
                ${matureClause}
                ${verifiedClause}
                ${recentClause}
                ${trendingWhereClause}
                ${homeClause}
                ${homeRecentClause}
                ${idClause}
                ${ownerIdClause}
                ${queryClause}
                ${tagClause}
            ORDER BY ${orderClause}
            LIMIT ? OFFSET ?
        `,
        [
            ...readVisibilityParams,
            ...checkCollectionParams,
            ...interactionParams,
            ...notificationsParams,
            ...joinParams,
            ...trendingParams,
            ...blockParams,
            ...visibilityParams,
            ...recentParams,
            ...homeParams,
            ...homeRecentParams,
            ...idParams,
            ...ownerIdParams,
            ...queryParams,
            ...tagParams,
            ...orderParams,
            limit,
            offset
        ]
    );

    assertDbSuccess(result);

    const countResult = db.characters.query<{ total: number }>(
        `
            SELECT COUNT(*) as total
            FROM main.published
            LEFT JOIN users.users
                ON users.id = published.ownerId
            LEFT JOIN users.usernames
                ON usernames.userId = users.id
                AND usernames.isPrimary = 1
            LEFT JOIN badges.badges verifiedBadges
                ON verifiedBadges.id = users.id
                AND verifiedBadges.type = 'VERIFIED'
            LEFT JOIN interactions.hides
                ON hides.target = published.id
                AND hides.source = ?
            LEFT JOIN interactions.follows
                ON follows.target = published.ownerId
                AND follows.source = ?
            LEFT JOIN interactions.friends friendsOut
                ON friendsOut.source = ?
                AND friendsOut.target = published.ownerId
            LEFT JOIN interactions.friends friendsIn
                ON friendsIn.source = published.ownerId
                AND friendsIn.target = ?
            ${trendingJoin}
            WHERE 1 = 1
                ${hideWhereClause}
                ${blockClause}
                AND ${visibilityCondition}
                ${matureClause}
                ${verifiedClause}
                ${recentClause}
                ${trendingWhereClause}
                ${homeClause}
                ${homeRecentClause}
                ${idClause}
                ${ownerIdClause}
                ${queryClause}
                ${tagClause}
        `,
        [
            ...joinParams,
            ...trendingParams,
            ...blockParams,
            ...visibilityParams,
            ...recentParams,
            ...homeParams,
            ...homeRecentParams,
            ...idParams,
            ...ownerIdParams,
            ...queryParams,
            ...tagParams
        ]
    );

    assertDbSuccess(countResult);

    const totalCount = countResult.rows[0]?.total || 0;

    const parsedRows = result.rows.map(row => {
        delete row.ownerId;

        const owner = parseJson(row.owner);

        if (owner && typeof owner.badges === "string") {
            owner.badges = parseJson(owner.badges);
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const formattedRow: any = {
            ...row,
            owner,
            badges: parseJson(row.badges),
            tags: parseJson(row.tags),
            interactions: parseJson(row.interactions),
            notifications: parseJson(row.notifications),
            isReadable: Boolean(row.isReadable),
            ...(getAs !== undefined && { isCharacterInAnyCollections: Boolean(row.isCharacterInAnyCollections) })
        };

        if (includeMedia) {
            formattedRow.media = parseJson(row.media) || [];
        } else {
            delete formattedRow.media;
        }

        if (includeChangelogs) {
            formattedRow.changelogs = parseJson(row.changelogs) || [];
        } else {
            delete formattedRow.changelogs;
        }

        return formattedRow as GetPublishedCharacterItemType;
    });

    return {
        items: parsedRows,
        count: totalCount
    };
}
