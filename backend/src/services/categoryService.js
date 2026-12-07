// Reglas de negocio de categorías
const AppError = require('../utils/AppError');
const categoryRepository = require('../repositories/categoryRepository');
const eventRepository = require('../repositories/eventRepository');

const listCategories = (includeInactive) => categoryRepository.list({ includeInactive });

const createCategory = (data) => categoryRepository.create(data);

async function updateCategory(id, data) {
  const category = await categoryRepository.updateById(id, data);
  if (!category) throw AppError.notFound('Categoría no encontrada');
  return category;
}

// No se borra una categoría con eventos
async function deleteCategory(id) {
  const used = await eventRepository.countByCategory(id);
  if (used > 0) throw AppError.conflict(`La categoría tiene ${used} evento(s). Desactívela en lugar de borrarla.`);
  const deleted = await categoryRepository.deleteById(id);
  if (!deleted) throw AppError.notFound('Categoría no encontrada');
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };