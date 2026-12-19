import { useCategorySelection, usePackConflicts, usePackSelectionActions } from '@/contexts';
import { Category, Pack } from '@/models';
import { Button } from '@/theming/components';
import { Accordion, Box, Flex, Grid, Image, Text, useAccordionItemContext, useSlotRecipe, VStack } from '@chakra-ui/react';
import { JSX, ReactNode, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  buildCategoryTree,
  CategoryTreeNode,
} from '../../utils/categories';
import { PackItem } from './PackItem';

interface CategoriesAccordionProps {
  categories: Category[];
}

interface CategoryNodeProps {
  node: CategoryTreeNode;
  defaultOpenFirst?: boolean;
  eager?: boolean;
}

function CategoryNodeAccordion({ node, defaultOpenFirst }: CategoryNodeProps): JSX.Element {
  const children = Array.from(node.children.values());
  const defaultValue = defaultOpenFirst && children.length > 0 ? [children[0].fullPath] : undefined;

  return (
    <Accordion.Root collapsible={true} multiple={true} defaultValue={defaultValue}>
      {children.map(childNode => (
        <CategoryNodeItem
          key={childNode.fullPath}
          node={childNode}
          eager={defaultValue?.includes(childNode.fullPath)}
        />
      ))}
    </Accordion.Root>
  );
}

/** Defers each category until its first expansion, then retains its mounted cards. */
function ExpandedOnce({ children }: { children: ReactNode }): ReactNode {
  const { expanded } = useAccordionItemContext();
  const [hasExpanded, setHasExpanded] = useState(expanded);

  // Derived during render rather than in an effect: the guard makes it converge in one
  // extra render, with no intermediate paint of an empty body.
  if (expanded && !hasExpanded) {
    setHasExpanded(true);
  }

  return hasExpanded ? children : null;
}

function CategoryIndicator(): JSX.Element {
  const { expanded } = useAccordionItemContext();

  return (
    <Accordion.ItemIndicator as={'span'} color={'home.muted'}>
      {expanded ? <Minus size={18} /> : <Plus size={18} />}
    </Accordion.ItemIndicator>
  );
}

interface PickAllButtonProps {
  category: Category;
}

function PickAllButton({ category }: PickAllButtonProps): JSX.Element | null {
  const { expanded } = useAccordionItemContext();
  const selectedIds = useCategorySelection(category.id);
  const { toggleAll } = usePackSelectionActions();
  const recipe = useSlotRecipe({ key: 'catalog' });
  const styles = recipe();
  const availablePacks = category.packs.filter(pack => !pack.disabled);
  const allSelected = availablePacks.length > 0 && availablePacks.every(pack => selectedIds?.has(pack.id));

  if (!expanded) {
    return null;
  }

  return (
    <Button
      css={styles.categoryControls}
      type={'button'}
      variant={'ghost'}
      size={'sm'}
      aria-pressed={allSelected}
      disabled={availablePacks.length === 0}
      onClick={() => toggleAll(category.id)}
    >
      {'Pick All'}
      <Image src={'/assets/images/pickle.png'} alt={''} boxSize={'6'} objectFit={'contain'} imageRendering={'pixelated'} />
    </Button>
  );
}

interface PackGridProps {
  categoryId: string;
  packs: Pack[];
  eager?: boolean;
}

/** Reads selection per category; memoized cards update only when their own state changes. */
function PackGrid({ categoryId, packs, eager }: PackGridProps): JSX.Element {
  const selectedIds = useCategorySelection(categoryId);
  const { warningsByPack } = usePackConflicts();

  return (
    <Grid
      templateColumns={{
        base: 'repeat(auto-fill, minmax(min(100%, 140px), 1fr))',
        xl: 'repeat(6, minmax(0, 1fr))',
      }}
      gap={'3'}
    >
      {packs.map(pack => (
        <PackItem
          key={pack.id}
          pack={pack}
          categoryId={categoryId}
          selected={selectedIds?.has(pack.id) ?? false}
          conflictsWith={warningsByPack.get(`${categoryId}/${pack.id}`)}
          eager={eager}
        />
      ))}
    </Grid>
  );
}

function CategoryNodeItem({ node, eager }: CategoryNodeProps): JSX.Element {
  const { isCategoryExclusive } = usePackSelectionActions();
  const children = Array.from(node.children.values());
  const hasPacks = node.category && node.category.packs.length > 0;
  const hasChildren = children.length > 0;
  const hasMessage = node.category?.message;

  return (
    <Accordion.Item value={node.fullPath}>
      <Flex align={'center'}>
        <Box as={'h2'} flex={'1'} minW={0}>
          <Accordion.ItemTrigger>
            <Text as={'span'} fontSize={{ base: 'md', md: 'lg' }} flex={'1'} textAlign={'left'}>
              {node.name}
            </Text>
            <CategoryIndicator />
          </Accordion.ItemTrigger>
        </Box>
        {hasPacks && node.category && !isCategoryExclusive(node.category.id) && <PickAllButton category={node.category} />}
      </Flex>

      <Accordion.ItemContent>
        <Accordion.ItemBody>
          <ExpandedOnce>
            <VStack align={'stretch'} gap={'4'}>
              {hasMessage && (
                <Box p={3} borderRadius={'xl'} bg={`status.${node.category!.message!.severity}`}>
                  <Text color={'fg'} fontWeight={'medium'} dangerouslySetInnerHTML={{ __html: node.category!.message!.text }}>
                  </Text>
                </Box>
              )}

              {hasPacks && node.category && (
                <PackGrid
                  categoryId={node.category.id}
                  packs={node.category.packs}
                  eager={eager}
                />
              )}

              {hasChildren && <CategoryNodeAccordion node={node} />}
            </VStack>
          </ExpandedOnce>
        </Accordion.ItemBody>
      </Accordion.ItemContent>
    </Accordion.Item>
  );
}

export function CategoriesAccordion({ categories }: CategoriesAccordionProps): JSX.Element {
  const rootNode = buildCategoryTree(categories);

  return <CategoryNodeAccordion node={rootNode} defaultOpenFirst={true} />;
}
