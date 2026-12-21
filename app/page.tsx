import { TwoStacks } from "@/components/two-stacks";
import { LanguageProvider } from "@/components/language";

export default function Home() {
  return (
    <LanguageProvider>
      <TwoStacks />
    </LanguageProvider>
  );
}
