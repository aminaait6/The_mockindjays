import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface PlaceholderSectionProps {
  title: string;
  description: string;
  /** Ce qui sera construit ici, pour guider l'equipe. */
  todo: string[];
}

/** Carte "a construire" affichee dans les espaces vides du scaffold. */
export function PlaceholderSection({ title, description, todo }: PlaceholderSectionProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <CardTitle>{title}</CardTitle>
          <Badge variant="secondary">a construire</Badge>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {todo.map((item) => (
            <li key={item} className="flex gap-2">
              <span aria-hidden className="text-secondary">
                —
              </span>
              {item}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
