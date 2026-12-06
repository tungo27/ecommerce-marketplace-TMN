import { format, transports } from 'winston';
import * as winston from 'winston';
import 'winston-daily-rotate-file';

const isProduction = process.env.NODE_ENV === 'production';

// Trên môi trường production (Render) filesystem là tạm thời, nên chỉ ghi log
// ra stdout để Render thu thập. File log chỉ dùng khi chạy local.
const fileTransports = isProduction
  ? []
  : [
      // Ghi log lỗi ra file theo ngày
      new transports.DailyRotateFile({
        filename: 'logs/error-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m', // Tối đa 20MB cho mỗi file log
        maxFiles: '14d', // Giữ file log trong vòng 14 ngày
        level: 'error',
      }),
      new transports.DailyRotateFile({
        filename: 'logs/combined-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '14d',
      }),
    ];

// Cấu hình chính của Winston
export const winstonConfig: winston.LoggerOptions = {
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    format.splat(),
    format.json() // Lưu dưới định dạng JSON để dễ query và phân tích
  ),
  transports: [
    // Ghi ra console khi chạy ở môi trường dev
    new transports.Console({
      format: format.combine(
        format.colorize(),
        format.printf(({ timestamp, level, message, stack }) => {
          return `${timestamp} ${level}: ${message} ${stack ? '\n' + stack : ''}`;
        })
      ),
    }),
    ...fileTransports,
  ],
};
