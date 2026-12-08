// Route modules import @workspace/db, and that package throws while the
// process has no URL. These unit tests mock the pool and never connect.
// A real DATABASE_URL, when the shell already has one, is left untouched.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    "postgresql://kapitsa_unit:unused@127.0.0.1:9/kapitsa_unit";
}
