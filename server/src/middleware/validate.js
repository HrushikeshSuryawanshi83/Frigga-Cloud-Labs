const ApiError = require('../utils/ApiError');

/**
 * Validate req.body / req.query / req.params against Zod schemas.
 * Parsed (coerced + stripped) values replace the originals.
 *   validate({ body: schema, query: schema, params: schema })
 */
const validate = (schemas) => (req, res, next) => {
  const errors = [];
  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) continue;
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({ field: [part, ...issue.path].join('.'), message: issue.message });
      }
    } else {
      req[part] = result.data;
    }
  }
  if (errors.length) {
    return next(ApiError.badRequest(errors[0].message || 'Validation failed', errors));
  }
  return next();
};

module.exports = validate;
