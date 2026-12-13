import Product from '../models/Product.js';
import { InventoryMovement } from '../models/Commerce.js';

/**
 * Take stock for an order. Each decrement is a single atomic update guarded by
 * `stock >= quantity`, so two buyers cannot get the last unit.
 * If one line fails, the lines already taken are given back before the error.
 */
export async function reserveStock(lines, { order, actor } = {}) {
  const taken = [];
  for (const line of lines) {
    const before = await Product.findById(line.product).select('stock').lean();
    const res = await Product.updateOne(
      { _id: line.product, stock: { $gte: line.quantity } },
      { $inc: { stock: -line.quantity, sold: line.quantity } }
    );
    if (res.modifiedCount !== 1) {
      for (const done of taken) {
        await Product.updateOne({ _id: done.product }, { $inc: { stock: done.quantity, sold: -done.quantity } });
      }
      const product = await Product.findById(line.product).select('name stock').lean();
      const left = product?.stock ?? 0;
      const error = new Error(
        left > 0 ? `${product?.name || 'An item'} has only ${left} left in stock` : `${product?.name || 'An item'} just went out of stock`
      );
      error.status = 409;
      error.statusCode = 409;
      throw error;
    }
    taken.push({ product: line.product, quantity: line.quantity });
    await InventoryMovement.create({
      product: line.product,
      type: 'sale',
      quantity: -line.quantity,
      previous: before?.stock ?? line.quantity,
      next: Math.max(0, (before?.stock ?? line.quantity) - line.quantity),
      order,
      actor,
      note: 'Order placed',
    });
  }
  return taken;
}

/** Give stock back on cancel or refund and record why. */
export async function releaseStock(items, { order, actor, type = 'cancel', note = '' } = {}) {
  for (const item of items) {
    const before = await Product.findById(item.product).select('stock').lean();
    if (!before) continue;
    await Product.updateOne(
      { _id: item.product },
      { $inc: { stock: item.quantity, sold: -item.quantity } }
    );
    const after = await Product.findById(item.product).select('stock').lean();
    await InventoryMovement.create({
      product: item.product,
      type,
      quantity: item.quantity,
      previous: before.stock,
      next: Math.max(0, after?.stock ?? 0),
      order,
      actor,
      note: note || 'Stock returned',
    });
  }
  // Recompute low-stock alerts after restocking
  if (type !== 'cancel') {
    const low = await Product.find({ stock: { $lte: 5 } }).select('name slug stock');
    if (low.length) await notifyAdmins({
      type: 'stock',
      title: low.some((p) => p.stock > 0) ? 'Low stock recovered' : 'Still out of stock',
      body: low.map((p) => `${p.name} now has ${p.stock} units`).join(', '),
      link: '/admin/inventory/low-stock',
    });
  }
}

/** Admin restock or correction. Never lets stock go below zero. */
export async function adjustStock({ productId, quantity, mode = 'restock', note = '', actor }) {
  const product = await Product.findById(productId).select('stock name');
  if (!product) {
    const error = new Error('Product not found');
    error.status = 404;
    throw error;
  }
  const previous = product.stock;
  const next = mode === 'set' ? Math.max(0, Math.floor(quantity)) : Math.max(0, previous + Math.floor(quantity));
  const delta = next - previous;
  await Product.updateOne({ _id: product._id }, { $set: { stock: next } });
  if (delta !== 0) {
    await InventoryMovement.create({
      product: product._id,
      type: mode === 'set' ? 'adjust' : 'restock',
      quantity: delta,
      previous,
      next,
      actor,
      note: note || (mode === 'set' ? 'Stock corrected' : 'Restock'),
    });
  }
  return { productId: product._id, previous, next, delta };
}
