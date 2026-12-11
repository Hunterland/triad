import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type EventResourceKey =
  | 'eventId'
  | 'categoryId'
  | 'participantId'
  | 'assignmentId'
  | 'configurationId'
  | 'criterionId'
  | 'eventStaffId'
  | 'battleId'
  | 'roundId'
  | 'scorecardId';

@Injectable()
export class EventResourceResolverService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveEventId(
    resource: EventResourceKey,
    resourceId: string,
    params: Record<string, string | undefined> = {},
  ): Promise<string> {
    switch (resource) {
      case 'eventId':
        return resourceId;

      case 'categoryId': {
        const category = await this.prisma.category.findUnique({
          where: { id: resourceId },
          select: { eventId: true },
        });

        if (!category) this.notFound();
        return category.eventId;
      }

      case 'participantId': {
        const participant = await this.prisma.eventParticipant.findUnique({
          where: { id: resourceId },
          select: {
            eventId: true,
            category: { select: { eventId: true } },
          },
        });

        if (
          !participant ||
          participant.eventId !== participant.category.eventId
        ) {
          this.notFound();
        }

        return participant.eventId;
      }

      case 'assignmentId': {
        const assignment = await this.prisma.judgeAssignment.findUnique({
          where: { id: resourceId },
          select: {
            categoryId: true,
            category: { select: { eventId: true } },
            eventStaff: { select: { eventId: true } },
          },
        });

        if (
          !assignment ||
          (assignment.categoryId !== params.categoryId &&
            params.categoryId !== undefined) ||
          assignment.category.eventId !== assignment.eventStaff.eventId
        ) {
          this.notFound();
        }

        return assignment.category.eventId;
      }

      case 'configurationId': {
        const configuration = await this.prisma.judgingConfiguration.findUnique(
          {
            where: { id: resourceId },
            select: {
              categoryId: true,
              category: { select: { eventId: true } },
            },
          },
        );

        if (
          !configuration ||
          (params.categoryId !== undefined &&
            configuration.categoryId !== params.categoryId)
        ) {
          this.notFound();
        }

        return configuration.category.eventId;
      }

      case 'criterionId': {
        const criterion = await this.prisma.judgeCriterion.findUnique({
          where: { id: resourceId },
          select: {
            judgingConfiguration: {
              select: {
                id: true,
                categoryId: true,
                category: { select: { eventId: true } },
              },
            },
          },
        });

        if (
          !criterion ||
          (params.configurationId !== undefined &&
            criterion.judgingConfiguration.id !== params.configurationId) ||
          (params.categoryId !== undefined &&
            criterion.judgingConfiguration.categoryId !== params.categoryId)
        ) {
          this.notFound();
        }

        return criterion.judgingConfiguration.category.eventId;
      }

      case 'eventStaffId': {
        const eventStaff = await this.prisma.eventStaff.findUnique({
          where: { id: resourceId },
          select: { eventId: true },
        });

        if (!eventStaff) this.notFound();
        return eventStaff.eventId;
      }

      case 'battleId': {
        const battle = await this.prisma.battle.findUnique({
          where: { id: resourceId },
          select: {
            bracket: { select: { eventId: true } },
          },
        });

        if (!battle) this.notFound();
        return battle.bracket.eventId;
      }

      case 'roundId': {
        const round = await this.prisma.round.findUnique({
          where: { id: resourceId },
          select: {
            battle: {
              select: {
                bracket: { select: { eventId: true } },
              },
            },
          },
        });

        if (!round) this.notFound();
        return round.battle.bracket.eventId;
      }

      case 'scorecardId': {
        const scorecard = await this.prisma.judgeScorecard.findUnique({
          where: { id: resourceId },
          select: {
            judgeAssignment: {
              select: {
                categoryId: true,
                category: { select: { eventId: true } },
                eventStaff: { select: { eventId: true } },
              },
            },
            round: {
              select: {
                battle: {
                  select: {
                    bracket: {
                      select: {
                        eventId: true,
                        categoryId: true,
                      },
                    },
                  },
                },
              },
            },
            judgingConfiguration: {
              select: {
                categoryId: true,
                category: { select: { eventId: true } },
              },
            },
          },
        });

        if (!scorecard) this.notFound();

        const assignment = scorecard.judgeAssignment;
        const bracket = scorecard.round.battle.bracket;
        const configuration = scorecard.judgingConfiguration;

        const categoryIds = [
          assignment.categoryId,
          bracket.categoryId,
          configuration.categoryId,
        ];

        const eventIds = [
          assignment.category.eventId,
          assignment.eventStaff.eventId,
          bracket.eventId,
          configuration.category.eventId,
        ];

        if (new Set(categoryIds).size !== 1 || new Set(eventIds).size !== 1) {
          this.notFound();
        }

        return bracket.eventId;
      }

      default:
        this.notFound();
    }
  }

  private notFound(): never {
    throw new NotFoundException(
      'Recurso não encontrado ou com vínculo inconsistente.',
    );
  }
}
