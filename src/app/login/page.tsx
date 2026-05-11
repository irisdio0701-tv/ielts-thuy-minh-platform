export default function LoginPage({ searchParams }: { searchParams?: { next?: string } }) {
  const showDevelopmentRole = process.env.NODE_ENV !== "production" || process.env.AUTH_ALLOW_DEVELOPMENT_LOGIN === "true";

  return (
    <section className="page-hero auth-page">
      <p className="kicker">Secure Access</p>
      <h1>Sign in to IELTS THÙY MINH</h1>
      <p>Use a platform account to access protected student, teacher, or administration workflows.</p>
      <form className="panel auth-form" action="/api/auth/login" method="post">
        <input type="hidden" name="next" value={searchParams?.next ?? "/ielts-general-online"} />
        <label className="friendly-field"><span>Email</span><input name="email" type="email" required placeholder="student@example.com" /></label>
        <label className="friendly-field"><span>Password</span><input name="password" type="password" required placeholder="Enter your password" /></label>
        {showDevelopmentRole ? (
          <>
            <label className="friendly-field"><span>Development role</span><select name="role" defaultValue="student"><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option><option value="super_admin">Super Admin</option></select></label>
            <p className="muted-note">This local role selector is for development access only. Production login must use a configured authentication provider.</p>
          </>
        ) : (
          <p className="muted-note">Production sign-in requires the configured authentication provider. Development role selection is hidden.</p>
        )}
        <button type="submit">Sign In</button>
      </form>
    </section>
  );
}
