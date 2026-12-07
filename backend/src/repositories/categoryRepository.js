// Acceso a datos de categorías
const Category = require('../models/Category');

module.exports = {
  create: (data) => Category.create(data),
  findById: (id) => Category.findById(id),
  list: ({ includeInactive = false } = {}) => Category.find(includeInactive ? {} : { isActive: true }).sort({ name: 1 }),
  updateById: (id, update) => Category.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true }),
  deleteById: (id) => Category.findByIdAndDelete(id),
};