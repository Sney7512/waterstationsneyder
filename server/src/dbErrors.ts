/** Turns a MySQL connection error into a sentence saying what to fix. Used by the command-line scripts. */
export function explainDbError(error: unknown): string {
  const { code, message } = error as { code?: string; message?: string };
  switch (code) {
    case "ENOENT":
      return `Certificate file not found: ${message}`;
    case "ENOTFOUND":
      return "Host not found. Check the endpoint in DATABASE_URL (RDS → your database → Connectivity).";
    case "ECONNREFUSED":
      return "Nothing is listening there. Check the host and port, and that the database is running.";
    case "ETIMEDOUT":
      return "No answer. On RDS this usually means the security group doesn't allow your IP, or the database isn't publicly accessible.";
    case "ER_ACCESS_DENIED_ERROR":
      return "Wrong username or password. Special characters in the password must be URL-encoded (@ → %40).";
    case "ER_BAD_DB_ERROR":
      return "That database doesn't exist yet. Run CREATE DATABASE in Workbench (see server/README.md).";
    case "ER_DBACCESS_DENIED_ERROR":
      return "This user can't use that database, or it doesn't exist. Check the name at the end of DATABASE_URL and the GRANT (see server/README.md).";
    case "ERR_TLS_CERT_ALTNAME_INVALID":
    case "SELF_SIGNED_CERT_IN_CHAIN":
    case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
    case "UNABLE_TO_GET_ISSUER_CERT_LOCALLY":
      return `TLS certificate check failed (${code}). Use Amazon's global-bundle.pem and the RDS endpoint name, not an IP address.`;
    default:
      if (message && /certificate/i.test(message)) {
        return `TLS certificate check failed: ${message}\n      → Use Amazon's global-bundle.pem and the RDS endpoint name, not an IP address.`;
      }
      return message ?? String(error);
  }
}
