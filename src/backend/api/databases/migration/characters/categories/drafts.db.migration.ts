import { DateTime } from "luxon";

import { db, mdb } from "../../../db.js";
import { log } from "../../../../instances.js";

const result = mdb.profiles.query("SELECT * from categories_draft");

db.characters.transaction(async q => {
    if (!result.success) return log.db.error(result.error).save();

    for (const d of result.rows) {
        if (d.id === "metadata") {
            d.id = "other";
            d.name = "Other";
            d.position = 99;
        }

        const result = q(
            `INSERT INTO draft_categories (
                assetId,
                categoryId, 
                types, 
                label,
                position,
                createdBy,
                updatedDate,
                createdDate
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                d.profile,
                d.id,
                d.id,
                d.name,
                d.position,
                d.updated_by,
                DateTime.fromSQL(d.updated_date as string, { zone: "utc" }).toISO(),
                DateTime.fromSQL(d.updated_date as string, { zone: "utc" }).toISO()
            ]
        );

        if (!result.success) {
            log.db.error(result.error).save();
            continue;
        }
    }
});
