import { type InferSchemaType, Schema, model, models, type Model } from "mongoose";

/** Mesas y barras donde se abren pedidos. El admin las agrega o quita desde el POS. */
const tableSchema = new Schema({
  name: { type: String, required: true, trim: true, unique: true },
  order: { type: Number, default: 0 },
});

export type TableDoc = InferSchemaType<typeof tableSchema>;
export const Table: Model<TableDoc> = models.Table ?? model("Table", tableSchema);
