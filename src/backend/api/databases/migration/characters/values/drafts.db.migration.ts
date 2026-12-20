import { DateTime } from "luxon";

import { db, mdb } from "../../../db.js";
import { log } from "../../../../instances.js";

const result = mdb.profiles.query("SELECT * from values_draft");

db.characters.transaction(async q => {
    if (!result.success) return log.db.error(result.error).save();

    for (const d of result.rows) {
        const result = q(
            `INSERT INTO draft_values (
                assetId,
                fieldId,
                authorId,
                content,
                date
            ) VALUES (?, ?, ?, ?, ?)`,
            [
                d.profile,
                d.id,
                d.user,
                d.text,
                DateTime.fromSQL(d.date as string, { zone: "utc" }).toISO()
            ]
        );

        if (!result.success) {
            log.db.error(result.error).save();
            continue;
        }
    }
});
