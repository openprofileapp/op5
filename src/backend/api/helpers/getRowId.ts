export type RowCategory =
    | "name"
    | "astral"
    | "physical"
    | "supernatural"
    | "personality"
    | "choice"
    | "likeness"
    | "favorites"
    | "beliefs"
    | "interactions"
    | "reactions"
    | "emotional"
    | "health";

export interface RowInfo {
    rowId: string;
    category: RowCategory | "unknown";
}

export const ROW_MAP: Record<string, string[]> = {
    "1": ["full_name"],
    "2": ["first_name", "middle_name", "last_name"],
    "3": ["nickname"],
    "4": ["alias"],
    "5": ["alter_ego"],
    "6": ["prefix", "suffix", "pronouns"],
    "7": ["former_name"],
    "8": ["name_origin"],
    "9": ["personal_thoughts_name"],
    "10": ["birth_date", "living_status", "death_date"],
    "11": ["birthstone", "age", "birth_flower"],
    "12": ["zodiac_sign", "elemental_sign", "chinese_sign"],
    "13": ["birth_event"],
    "14": ["death_event"],
    "15": ["personal_thoughts_astrology"],
    "16": ["body_height", "body_length", "body_width"],
    "17": ["body_type", "body_build", "body_mass"],
    "18": ["species"],
    "19": ["body_weight", "gender", "ethnicity"],
    "20": ["body_color"],
    "21": ["physical_appearance"],
    "22": ["personal_thoughts_physical_appearance"],
    "23": ["gained_super_ability_date", "super_ability_status", "lost_super_ability_date"],
    "24": ["super_ability_name", "super_ability_faction", "super_ability_class"],
    "25": ["super_ability_booster", "super_ability_source", "super_ability_weakness"],
    "26": ["super_ability_description"],
    "27": ["super_ability_diagnosis_event"],
    "28": ["super_ability_prone"],
    "29": ["super_ability_immune"],
    "30": ["personal_thoughts_super_ability"],
    "31": ["primary_personality_trait_1", "secondary_personality_trait_1", "tertiary_personality_trait_1"],
    "32": ["primary_personality_trait_2", "secondary_personality_trait_2", "tertiary_personality_trait_2"],
    "33": ["personal_thoughts_personality_trait"],
    "34": ["topic_knowledge_1", "topic_knowledge_2", "topic_knowledge_3"],
    "35": ["topic_knowledge_4", "topic_knowledge_5", "topic_knowledge_6"],
    "36": ["personal_thoughts_knowledge"],
    "37": ["hobby_1", "hobby_2", "hobby_3"],
    "38": ["hobby_4", "hobby_5", "hobby_6"],
    "39": ["personal_thoughts_hobby"],
    "40": ["habit_1", "habit_2", "habit_3"],
    "41": ["habit_4", "habit_5", "habit_6"],
    "42": ["personal_thoughts_habit"],
    "43": ["addiction_1", "addiction_2", "addiction_3"],
    "44": ["addiction_4", "addiction_5", "addiction_6"],
    "45": ["personal_thoughts_addiction"],
    "46": ["regret_1", "regret_2", "regret_3"],
    "47": ["regret_4", "regret_5", "regret_6"],
    "48": ["personal_thoughts_regret"],
    "49": ["love_1", "love_2", "love_3"],
    "50": ["love_4", "love_5", "love_6"],
    "51": ["love_7", "love_8", "love_9"],
    "52": ["like_1", "like_2", "like_3"],
    "53": ["like_4", "like_5", "like_6"],
    "54": ["like_7", "like_8", "like_9"],
    "55": ["dislike_1", "dislike_2", "dislike_3"],
    "56": ["dislike_4", "dislike_5", "dislike_6"],
    "57": ["dislike_7", "dislike_8", "dislike_9"],
    "58": ["hate_1", "hate_2", "hate_3"],
    "59": ["hate_4", "hate_5", "hate_6"],
    "60": ["hate_7", "hate_8", "hate_9"],
    "61": ["personal_thoughts_likeness_scale"],
    "62": ["favorite_1", "favorite_2", "favorite_3"],
    "63": ["favorite_4", "favorite_5", "favorite_6"],
    "64": ["favorite_7", "favorite_8", "favorite_9"],
    "65": ["favorite_10", "favorite_11", "favorite_12"],
    "66": ["favorite_13", "favorite_14", "favorite_15"],
    "67": ["favorite_16", "favorite_17", "favorite_18"],
    "68": ["favorite_19", "favorite_20", "favorite_21"],
    "69": ["favorite_22", "favorite_23", "favorite_24"],
    "70": ["favorite_25", "favorite_26", "favorite_27"],
    "71": ["favorite_28", "favorite_29", "favorite_30"],
    "72": ["favorite_31", "favorite_32", "favorite_33"],
    "73": ["favorite_34", "favorite_35", "favorite_36"],
    "74": ["favorite_37", "favorite_38", "favorite_39"],
    "75": ["favorite_40", "favorite_41", "favorite_42"],
    "76": ["favorite_personal_thoughts"],
    "77": ["beliefs_religion"],
    "78": ["beliefs_political"],
    "79": ["beliefs_equal_rights"],
    "80": ["beliefs_spirituality"],
    "81": ["beliefs_superstition"],
    "82": ["beliefs_otherworldly"],
    "83": ["social_preference", "social_view", "social_role"],
    "84": ["voice_sound", "voice_speed", "voice_accent"],
    "85": ["walk_speed", "walk_style", "dominant_limb"],
    "86": ["postures"],
    "87": ["common_behaviors"],
    "88": ["persistent_decisions"],
    "89": ["attention_span"],
    "90": ["etiquette"],
    "91": ["conflict_resolution"],
    "92": ["mindset"],
    "93": ["punctuality"],
    "94": ["physical_contact"],
    "95": ["dressing_style"],
    "96": ["accessories"],
    "97": ["daily_routine"],
    "98": ["reactions_death"],
    "99": ["reactions_pain"],
    "100": ["reactions_breakups"],
    "101": ["reactions_phobias"],
    "102": ["reactions_trauma"],
    "103": ["reactions_news"],
    "104": ["reactions_additional"],
    "105": ["trigger_affectionate"],
    "106": ["trigger_amazed"],
    "107": ["trigger_angry"],
    "108": ["trigger_annoyed"],
    "109": ["trigger_anxiety"],
    "110": ["trigger_ashamed"],
    "111": ["trigger_bored"],
    "112": ["trigger_calm"],
    "113": ["trigger_comfortable"],
    "114": ["trigger_confused"],
    "115": ["trigger_curious"],
    "116": ["trigger_determined"],
    "117": ["trigger_disgusted"],
    "118": ["trigger_embarrassed"],
    "119": ["trigger_excited"],
    "120": ["trigger_frustrated"],
    "121": ["trigger_guilty"],
    "122": ["trigger_happy"],
    "123": ["trigger_hopeful"],
    "124": ["trigger_hurt"],
    "125": ["trigger_insecure"],
    "126": ["trigger_jealous"],
    "127": ["trigger_lonely"],
    "128": ["trigger_lost"],
    "129": ["trigger_loved"],
    "130": ["trigger_nervous"],
    "131": ["trigger_overwhelmed"],
    "132": ["trigger_proud"],
    "133": ["trigger_relieved"],
    "134": ["trigger_resentful"],
    "135": ["trigger_sad"],
    "136": ["trigger_scared"],
    "137": ["trigger_self_conscious"],
    "138": ["trigger_shocked"],
    "139": ["trigger_stupid"],
    "140": ["trigger_surprised"],
    "141": ["trigger_trapped"],
    "142": ["trigger_uncomfortable"],
    "143": ["trigger_worried"],
    "144": ["trigger_additional"],
    "145": ["emotional_management"],
    "146": ["genetic_type"],
    "147": ["blood_type", "gained_health_condition_date", "health_condition_status"],
    "148": ["lost_health_condition_date", "health_condition_name", "health_condition_category"],
    "149": ["health_condition_booster"],
    "150": ["health_condition_source"],
    "151": ["health_condition_weakness"],
    "152": ["health_condition_description"],
    "153": ["health_condition_diagnosis_event"],
    "154": ["health_condition_prone"],
    "155": ["health_condition_immune"],
    "156": ["personal_thoughts_health_condition"],
};

function getCategoryByRowNumber(rowNum: number): RowCategory | "unknown" {
    if (rowNum >= 1 && rowNum <= 9) return "name";
    if (rowNum >= 10 && rowNum <= 15) return "astral";
    if (rowNum >= 16 && rowNum <= 22) return "physical";
    if (rowNum >= 23 && rowNum <= 30) return "supernatural";
    if (rowNum >= 31 && rowNum <= 39) return "personality";
    if (rowNum >= 40 && rowNum <= 48) return "choice";
    if (rowNum >= 49 && rowNum <= 61) return "likeness";
    if (rowNum >= 62 && rowNum <= 76) return "favorites";
    if (rowNum >= 77 && rowNum <= 82) return "beliefs";
    if (rowNum >= 83 && rowNum <= 97) return "interactions";
    if (rowNum >= 98 && rowNum <= 104) return "reactions";
    if (rowNum >= 105 && rowNum <= 145) return "emotional";
    if (rowNum >= 146 && rowNum <= 156) return "health";
    return "unknown";
}

const FIELD_TO_ROW = new Map<string, string>(
    Object.entries(ROW_MAP).flatMap(([rowId, fields]) =>
        fields.map((fieldId) => [fieldId, rowId] as const)
    )
);

export default function getRowId(fieldId: string): RowInfo {
    const rowId = FIELD_TO_ROW.get(fieldId);
    if (!rowId) {
        return { rowId: "0", category: "unknown" };
    }

    return {
        rowId,
        category: getCategoryByRowNumber(Number(rowId)),
    };
}
