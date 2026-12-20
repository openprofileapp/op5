import { db, mdb } from "../../../db.js";
import { log } from "../../../../instances.js";

const result = mdb.profiles.query("SELECT * from values_published");

db.characters.transaction(async q => {
    if (!result.success) return log.db.error(result.error).save();

    for (const d of result.rows) {
        const result = q(
            `INSERT INTO published_values (
                assetId,
                fieldId,
                content
            ) VALUES (?, ?, ?)`,
            [
                d.profile,
                d.id,
                d.text
            ]
        );

        if (!result.success) {
            log.db.error(result.error).save();
            continue;
        }
    }
});
