import { Suspense } from "react";
import { AvatarEditor } from "@/components/settings/AvatarEditor";
import { Page, PageHeader } from "@/components/ui/Page";
import { getAppSettings } from "@/lib/data/app-settings";

export default function AvatarPage() {
  return (
    <Page>
      <PageHeader title="Avatar" back={{ href: "/settings", label: "Settings" }} />
      <Suspense fallback={<div className="mb-4 size-28 animate-fade rounded-full bg-fill" />}>
        <Avatar />
      </Suspense>
      <p className="px-4 pb-8 text-center text-caption text-label-3">
        Avatar art: “Lorelei” by Lisa Wischofsky (CC0), drawn on this device with DiceBear.
      </p>
    </Page>
  );
}

async function Avatar() {
  const { avatar } = await getAppSettings();
  return <AvatarEditor initial={avatar} />;
}
