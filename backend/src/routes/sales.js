const router = require('express').Router();
const multer = require('multer');
const { z } = require('zod');
const controller = require('../controllers/salesController');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');
const AppError = require('../utils/AppError');

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const filterFields = {
  product_id: z.coerce.number().int().positive().optional(),
  from: date.optional(),
  to: date.optional(),
};
const listSchema = z.object({
  ...filterFields,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const generateSchema = z.object({
  start_date: date.optional(),
  end_date: date.optional(),
  seed: z.number().int().min(0).optional(),
});

const csv = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, done) =>
    file.originalname.toLowerCase().endsWith('.csv')
      ? done(null, true)
      : done(new AppError(400, 'INVALID_FILE', 'Only .csv files are allowed')),
}).single('file');

const receiveCsv = (req, res, next) =>
  csv(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const tooBig = err.code === 'LIMIT_FILE_SIZE';
      return next(
        new AppError(
          tooBig ? 413 : 400,
          'INVALID_FILE',
          tooBig ? 'The file is larger than 5 MB' : err.message,
        ),
      );
    }
    next(err);
  });

router.get('/', validate(listSchema, 'query'), controller.list);
router.get('/daily', validate(z.object(filterFields), 'query'), controller.daily);
router.get('/template', controller.template);
router.get('/months', controller.months);
router.get('/uploads', controller.uploads);
router.get(
  '/uploads/:id',
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  validate(
    z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
    'query',
  ),
  controller.uploadDetail,
);
router.post('/generate', requireRole(), validate(generateSchema), controller.generate);
router.post('/upload', requireRole(), receiveCsv, controller.upload);

module.exports = router;
