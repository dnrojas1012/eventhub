// Request validation middleware: revisa body, params o query con un esquema de Zod
// antes de llegar al controlador. Si algo esta mal, responde 400 con el detalle
const AppError = require('../utils/AppError');

const validate = (schemas) => (req, res, next) => {
  const details = [];
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        details.push({ location: part, field: issue.path.join('.'), message: issue.message });
      }
    } else if (part === 'body') {
      req.body = result.data; // datos ya limpios y con tipos correctos
    } else {
      req.validated = { ...req.validated, [part]: result.data };
    }
  }
  if (details.length) return next(AppError.badRequest('Datos inválidos', details));
  next();
};

module.exports = validate;