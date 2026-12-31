"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { isAram, signIn } from "@/auth";
import { HOME_TAG, LONGEST, LONGEST_NAME, addEntry, isGuestWall, mayWrite, setShown, takeDown } from "@/lib/guestbook";
import { checkInk } from "@/lib/ink";

export type Answer = "good" | "bad" | "enough";

const tidy = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

// no revalidatePath: the client already renders the new entry
export async function sign(form: { content: string; name: string; wall?: string; ink?: number[][]; website?: string }): Promise<Answer> {
  const content = tidy(form?.content);
  const name = tidy(form?.name);
  const ink = checkInk(form?.ink);
  if (!content || content.length > LONGEST || name.length > LONGEST_NAME || !(name || ink)) return "bad";
  if (form.website) return "good"; // honeypot
  try {
    const address = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    if (!(await mayWrite(address))) return "enough";
    await addEntry({
      name,
      content,
      timestamp: new Date().toISOString().split("T")[0],
      wall: isGuestWall(form.wall) ? form.wall : undefined,
      ink,
    });
    return "good";
  } catch (error) {
    console.error("Error signing the guestbook:", error);
    return "bad";
  }
}

export async function enter() {
  await signIn("github", { redirectTo: "/guestbook/desk" });
}

export async function remove(id: string) {
  if (!(await isAram()) || typeof id !== "string") throw new Error("Not allowed");
  await takeDown(id);
  revalidateTag(HOME_TAG);
  revalidatePath("/guestbook");
  revalidatePath("/guestbook/desk");
}

export async function feature(id: string, on: boolean) {
  if (!(await isAram()) || typeof id !== "string") throw new Error("Not allowed");
  await setShown(id, on === true);
  revalidateTag(HOME_TAG);
  revalidatePath("/guestbook/desk");
}
