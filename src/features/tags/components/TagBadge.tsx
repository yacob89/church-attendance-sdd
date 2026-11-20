import { Badge } from '@/components/ui/badge';
import type { TagRecord } from '../domain/tag';

export function TagBadge({ tag }: { tag: TagRecord }) {
  const style = tag.color
    ? {
        backgroundColor: `${tag.color}1a`,
        borderColor: `${tag.color}55`,
        color: tag.color,
      }
    : undefined;

  return (
    <Badge variant="outline" style={style}>
      {tag.name}
    </Badge>
  );
}
