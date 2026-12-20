import { GetPublishedCharacterItemType } from "./characters/character.type.js";
import { GetCollectionItemType } from "./collection.type.js";
import { GetUserItemType } from "./user.type.js";

export type AssetNameType = 
    | "USER"
    | "CHARACTER"
    | "COLLECTION"
    | "UNIVERSE"
    | "TEMPLATE"
    | "BLOCK"
    | "DATASET"
;

export type GetAssetType = 
    | GetUserItemType
    | GetPublishedCharacterItemType
    | GetCollectionItemType
;
