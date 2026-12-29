const { Sequelize } = require('sequelize');
require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
const dbUrl = process.env.DATABASE_URL || '';
const useSqlite = process.env.DB_DIALECT === 'sqlite' || dbUrl.startsWith('sqlite:');

const commonOptions = {
  logging: process.env.NODE_ENV === 'development' && process.env.DB_LOG === 'true' ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
    paranoid: true
  }
};

let sequelize;

if (useSqlite) {
  const storagePath = dbUrl.startsWith('sqlite:')
    ? dbUrl.replace(/^sqlite:(\/\/)?/, '') || './careconnect.sqlite'
    : process.env.DB_STORAGE || './careconnect.sqlite';
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: storagePath,
    ...commonOptions
  });
} else {
  const useSsl =
    process.env.DB_SSL === 'true' ||
    isProduction ||
    (dbUrl &&
      (dbUrl.includes('sslmode=require') ||
        dbUrl.includes('neon.tech') ||
        dbUrl.includes('supabase.co')));

  const pgOptions = {
    dialect: 'postgres',
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    ...(useSsl
      ? {
          dialectOptions: {
            ssl: {
              require: true,
              rejectUnauthorized: false
            }
          }
        }
      : {}),
    ...commonOptions
  };

  sequelize = dbUrl
    ? new Sequelize(dbUrl, pgOptions)
    : new Sequelize({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'careconnect',
        username: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '',
        ...pgOptions
      });
}

module.exports = sequelize;
