# Phone-assisted desktop enrollment

The desktop requests enrollment over an established, paired Ciel Connect session.
Android signs the server challenge and the desktop public-key ID with its existing
Keystore key. The server verifies both devices’ signatures and registers the
desktop key. The desktop stores its own private key with the OS keychain and can
refresh its tokens with the phone offline. No phone private key is transferred.

## Rollout

1. Apply the `addon-auth.patch` changes to the matching ciel-addon checkout.
2. Apply `auth/schema.sql` to the existing D1 database to create
   `device_delegations`, then build and deploy the addon-auth Worker. Preserve
   the existing signing secret and database binding.
3. Apply `android.patch` to the matching Ciel Android checkout, build and release
   the updated Android app.
4. Pair the updated phone with Ciel Desktop through Ciel Connect. Enrollment
   runs automatically when the phone advertises support.

Older phones can still relay requests while connected. Independent desktop
authorization requires both updates. Revoking the parent device prevents future
token refreshes for its enrolled computers. Previously issued tokens expire
within one hour. The server tests cover enrollment, replay and parent revocation.
