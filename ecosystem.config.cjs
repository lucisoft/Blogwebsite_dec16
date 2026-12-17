// pm2 process file: keeps the blog running, restarts it if it crashes, and starts it after a reboot.
//   pm2 start ecosystem.config.cjs     (first time)
//   pm2 reload nutpam                  (after an update, no downtime)
//   pm2 logs nutpam                    (see errors)
// All settings come from server/.env (see server/.env.production.example).
module.exports = {
  apps: [
    {
      name: 'nutpam',
      cwd: './server',
      script: 'src/index.js',
      instances: 1, // keep 1: the page cache and rate limits live in memory
      exec_mode: 'fork',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '400M',
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      time: true,
    },
  ],
};
