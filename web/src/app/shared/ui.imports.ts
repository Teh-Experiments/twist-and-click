import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmSkeleton } from '@spartan-ng/helm/skeleton';
import { DateCircleComponent } from './ui/date-circle/date-circle.component';
import { EmptyStateComponent } from './ui/empty-state/empty-state.component';
import { IconCircleComponent } from './ui/icon-circle/icon-circle.component';
import { NumberTileComponent } from './ui/number-tile/number-tile.component';
import { SpotlightComponent } from './ui/spotlight/spotlight.component';
import { StageComponent } from './ui/stage/stage.component';
import { TicketComponent } from './ui/ticket/ticket.component';
import { LoadFailedComponent } from './ui/load-failed/load-failed.component';
import { ListSkeletonComponent } from './ui/list-skeleton/list-skeleton.component';
import { PageHeaderComponent } from './ui/page-header/page-header.component';
import { PageFailedComponent } from './ui/page-failed/page-failed.component';
import { ShowAllComponent } from './ui/show-all/show-all.component';
import { StatusBadgeComponent } from './ui/status-badge/status-badge.component';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';

/** The building blocks almost every screen uses. Import more specific ones where needed. */
export const UI = [
  NgIcon,
  TranslatePipe,
  HlmButton,
  HlmBadge,
  HlmCardImports,
  HlmSkeleton,
  PageHeaderComponent,
  StatusBadgeComponent,
  EmptyStateComponent,
  ListSkeletonComponent,
  LoadFailedComponent,
  PageFailedComponent,
  ShowAllComponent,
  IconCircleComponent,
  NumberTileComponent,
  DateCircleComponent,
  HlmTooltip,
] as const;

/** The parts of the main screens' look: the dark stage, its disc, and the ticket for an open spot. */
export const STAGE = [StageComponent, SpotlightComponent, TicketComponent] as const;
