import { Suspense } from "react";
import { AvatarEditor } from "@/components/settings/AvatarEditor";
import { Page, PageHeader } from "@/components/ui/Page";
import { getAppSettings } from "@/lib/data/app-settings";

export default function AvatarPage() {
  return (
    <Page>
      <PageHeader title="Avatar" back={{ href: "/settings", label: "Settings" }} />
      <Suspense fallback={<div className="mx-auto size-40 animate-fade rounded-full bg-fill" />}>
        <Avatar />
      </Suspense>
      <p className="px-4 pb-8 text-center text-caption text-label-3">
        Avatar art: “Avataaars” by Pablo Stanley, drawn locally with DiceBear.
      </p>
    </Page>
  );
}

async function Avatar() {
  const { avatar } = await getAppSettings();
  return <AvatarEditor initial={avatar} />;
}
