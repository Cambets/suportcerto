import { Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<"input"> & {
  loading?: boolean;
  onLookup?: (value: string) => void;
};

export function CnpjInput({ loading, onLookup, onBlur, onKeyDown, value, className, ...rest }: Props) {
  const handleSearch = () => {
    onLookup?.(String(value ?? ""));
  };

  return (
    <div className="flex items-stretch gap-2 min-w-0">
      <Input
        {...rest}
        value={value as string}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleSearch();
          }
          onKeyDown?.(e);
        }}
        className={cn("font-mono tracking-wide flex-1 min-w-0", className)}
      />
      <Button
        type="button"
        variant="outline"
        onClick={handleSearch}
        disabled={loading}
        className="shrink-0 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 rounded-lg cursor-pointer shadow-none"
        title="Buscar dados do CNPJ na Receita Federal"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
        ) : (
          <Search className="h-4 w-4 text-slate-500" />
        )}
        <span>{loading ? "Buscando..." : "Buscar dados"}</span>
      </Button>
    </div>
  );
}
