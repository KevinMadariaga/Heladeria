import { type InferSchemaType, Schema, model, models, type Model } from "mongoose";

export const ORDER_STATUSES = ["open", "paid", "cancelled"] as const;

/**
 * Pedido abierto de una mesa/barra o un domicilio. Guarda qué se pidió, sin precios:
 * los precios y el stock se resuelven al cobrar (venta en transacción). Lo ven todos los cajeros.
 */
const orderSchema = new Schema(
  {
    kind: { type: String, enum: ["table", "delivery"], required: true },
    tableId: { type: Schema.Types.ObjectId, ref: "Table" },
    name: { type: String, required: true }, // copia del nombre de la mesa, o "Domicilio"
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        variant: String,
        addons: [String],
        qty: { type: Number, required: true },
        birthday: Boolean,
      },
    ],
    delivery: { customer: String, phone: String, address: String, notes: String, fee: Number },
    container: { qty: Number, fee: Number }, // fee = valor de cada porta
    status: { type: String, enum: ORDER_STATUSES, default: "open", index: true },
    rev: { type: Number, default: 0 }, // sube en cada guardado: evita pisar cambios de otro cajero
    createdBy: { id: String, name: String },
    updatedBy: { id: String, name: String },
    saleId: { type: Schema.Types.ObjectId, ref: "Sale" },
  },
  { timestamps: true },
);
// Una mesa solo puede tener un pedido abierto a la vez.
orderSchema.index({ tableId: 1 }, { unique: true, partialFilterExpression: { status: "open", tableId: { $exists: true } } });

export type OrderDoc = InferSchemaType<typeof orderSchema>;
export const Order: Model<OrderDoc> = models.Order ?? model("Order", orderSchema);
