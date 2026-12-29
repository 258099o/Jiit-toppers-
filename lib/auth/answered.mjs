/**
 * Our sign-in client throws when the server refuses, the same as when it cannot be reached.
 * This turns a refusal (a wrong code, too many tries) back into `{ error: { status } }`, so
 * the form can say what happened. An outage still throws.
 */
export async function answered(call) {
  try {
    return await call;
  } catch (thrown) {
    const status = Number(thrown?.error?.status ?? thrown?.status);
    if (status >= 400 && status < 500) return { data: null, error: { status } };
    throw thrown;
  }
}
