import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

// Deletes the logged-in user's account and everything they saved.
// The user always comes from their login cookie, never from the request body,
// so nobody can delete someone else's account.
export async function POST() {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    return NextResponse.json({ error: "You're not logged in." }, { status: 401 });
  }

  const userId = userData.user.id;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    console.error("delete-account: SUPABASE_SECRET_KEY or NEXT_PUBLIC_SUPABASE_URL is missing");
    return NextResponse.json(
      { error: "The server isn't set up to delete accounts yet (missing secret key)." },
      { status: 500 },
    );
  }

  // The admin client can delete users. It only ever runs on the server.
  const admin = createAdminClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Delete the user's saved data first. If these tables point at auth.users
  // without "on delete cascade", deleting the user would fail while they still have rows.
  const { error: decksError } = await admin.from("user_decks").delete().eq("owner_id", userId);
  if (decksError) {
    console.error("delete-account: deleting decks failed:", decksError.message);
    return NextResponse.json(
      { error: `Couldn't delete your decks: ${decksError.message}` },
      { status: 500 },
    );
  }

  const { error: collectionError } = await admin
    .from("user_collections")
    .delete()
    .eq("user_id", userId);
  if (collectionError) {
    console.error("delete-account: deleting collection failed:", collectionError.message);
    return NextResponse.json(
      { error: `Couldn't delete your collection: ${collectionError.message}` },
      { status: 500 },
    );
  }

  // Finally delete the login itself
  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error("delete-account: deleting the user failed:", deleteError.message);
    return NextResponse.json(
      { error: `Couldn't delete your account: ${deleteError.message}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}