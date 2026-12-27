import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BattlePhase,
  BattleSide,
  BattleStatus,
  BracketType,
  JudgePanelSize,
  Prisma,
  RegistrationStatus,
  RoundStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BracketViewResponseDto } from './dto/bracket-view-response.dto';
import { CreateBracketDto } from './dto/create-bracket.dto';
import { RoundResponseDto } from './dto/round-response.dto';
import { ConfigureBattleJudgePanelDto } from './dto/configure-battle-judge-panel.dto';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { EventAuthorizationService } from '../authorization/event-authorization.service';
import { EventPermission } from '../authorization/event-permissions';

@Injectable()
export class BracketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventAuthorizationService: EventAuthorizationService,
  ) {}

  private getJudgePanelSizeCount(size: JudgePanelSize): number {
    const sizes: Record<JudgePanelSize, number> = {
      [JudgePanelSize.THREE]: 3,
      [JudgePanelSize.FIVE]: 5,
      [JudgePanelSize.SEVEN]: 7,
      [JudgePanelSize.NINE]: 9,
    };

    return sizes[size];
  }

  async generate(dto: CreateBracketDto) {
    const event = await this.prisma.event.findUnique({
      where: { id: dto.eventId },
    });

    if (!event) {
      throw new NotFoundException('Evento não encontrado.');
    }

    if (!event.isActive) {
      throw new BadRequestException(
        'Não é possível gerar chave para evento inativo.',
      );
    }

    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new NotFoundException('Categoria não encontrada.');
    }

    if (!category.isActive) {
      throw new BadRequestException(
        'Não é possível gerar chave para categoria inativa.',
      );
    }

    if (category.eventId !== dto.eventId) {
      throw new BadRequestException(
        'A categoria informada não pertence ao evento informado.',
      );
    }

    const existingBracket = await this.prisma.bracket.findFirst({
      where: {
        eventId: dto.eventId,
        categoryId: dto.categoryId,
        type: dto.type,
      },
    });

    if (existingBracket) {
      throw new ConflictException(
        'Já existe uma chave para este evento, categoria e tipo.',
      );
    }

    const approvedRegistrations = await this.prisma.eventParticipant.findMany({
      where: {
        eventId: dto.eventId,
        categoryId: dto.categoryId,
        status: RegistrationStatus.APPROVED,
        isActive: true,
      },
      include: {
        athlete: true,
        crew: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const size = dto.type === BracketType.TOP8 ? 8 : 16;

    if (approvedRegistrations.length < size) {
      throw new BadRequestException(
        `Quantidade insuficiente de inscrições aprovadas para gerar chave ${dto.type}. Necessário: ${size}. Encontrado: ${approvedRegistrations.length}.`,
      );
    }

    if (approvedRegistrations.length > size) {
      throw new BadRequestException(
        `Há mais inscrições aprovadas do que o limite da chave ${dto.type}. Implemente filtro/pré-seleção antes de gerar a chave.`,
      );
    }

    const bracketName = `${event.name} - ${category.name} - ${dto.type}`;

    const firstPhase =
      dto.type === BracketType.TOP8
        ? BattlePhase.QUARTER_FINAL
        : BattlePhase.ROUND_OF_16;

    const numberOfBattles = size / 2;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const bracket = await tx.bracket.create({
          data: {
            eventId: dto.eventId,
            categoryId: dto.categoryId,
            type: dto.type,
            name: bracketName,
            isActive: true,
          },
        });

        const battlesData = Array.from(
          { length: numberOfBattles },
          (_, index) => ({
            bracketId: bracket.id,
            phase: firstPhase,
            order: index + 1,
            status: BattleStatus.PENDING,
            isActive: true,
          }),
        );

        await tx.battle.createMany({ data: battlesData });

        const battles = await tx.battle.findMany({
          where: { bracketId: bracket.id },
          orderBy: { order: 'asc' },
        });

        const battleCompetitorsData = battles.flatMap((battle, battleIndex) => {
          const redRegistration = approvedRegistrations[battleIndex * 2];
          const blueRegistration = approvedRegistrations[battleIndex * 2 + 1];

          if (!redRegistration || !blueRegistration) {
            throw new BadRequestException(
              'Não foi possível distribuir todas as inscrições aprovadas entre as batalhas.',
            );
          }

          return [
            {
              battleId: battle.id,
              eventParticipantId: redRegistration.id,
              side: BattleSide.RED,
              isActive: true,
            },
            {
              battleId: battle.id,
              eventParticipantId: blueRegistration.id,
              side: BattleSide.BLUE,
              isActive: true,
            },
          ];
        });

        await tx.battleCompetitor.createMany({
          data: battleCompetitorsData,
        });

        const battlesWithCompetitors = await tx.battle.findMany({
          where: {
            bracketId: bracket.id,
            isActive: true,
          },
          orderBy: [{ phase: 'asc' }, { order: 'asc' }],
          include: {
            competitors: {
              where: { isActive: true },
              orderBy: { side: 'asc' },
              include: {
                eventParticipant: {
                  include: {
                    athlete: true,
                    crew: true,
                  },
                },
              },
            },
          },
        });

        return {
          bracket,
          battles: battlesWithCompetitors.map((battle) =>
            this.mapBattleToResponse(battle),
          ),
          registrationsUsed: approvedRegistrations.map((registration) => ({
            id: registration.id,
            athleteId: registration.athleteId,
            athleteName: registration.athlete.name,
            athleteStageName: registration.athlete.stageName,
            crewId: registration.crewId,
            crewName: registration.crew?.name ?? null,
            status: registration.status,
          })),
        };
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Já existe uma chave para este evento, categoria e tipo.',
        );
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException(
          'Não foi possível associar os competidores à chave.',
        );
      }

      throw error;
    }
  }

  async findByEventAndCategory(
    eventId: string,
    categoryId: string,
  ): Promise<BracketViewResponseDto> {
    const bracket = await this.prisma.bracket.findFirst({
      where: {
        eventId,
        categoryId,
        isActive: true,
      },
      include: {
        battles: {
          where: { isActive: true },
          orderBy: [{ phase: 'asc' }, { order: 'asc' }],
          include: {
            competitors: {
              where: { isActive: true },
              orderBy: { side: 'asc' },
              include: {
                eventParticipant: {
                  include: {
                    athlete: true,
                    crew: true,
                  },
                },
              },
            },
          },
        },
        event: true,
        category: true,
      },
    });

    if (!bracket) {
      throw new NotFoundException(
        'Nenhuma chave ativa encontrada para este evento e categoria.',
      );
    }

    return {
      bracket: {
        id: bracket.id,
        eventId: bracket.eventId,
        categoryId: bracket.categoryId,
        type: bracket.type,
        name: bracket.name,
        isActive: bracket.isActive,
        createdAt: bracket.createdAt,
        updatedAt: bracket.updatedAt,
      },
      event: {
        id: bracket.event.id,
        name: bracket.event.name,
        slug: bracket.event.slug,
        description: bracket.event.description,
        location: bracket.event.location,
        startDate: bracket.event.startDate,
        endDate: bracket.event.endDate,
        isActive: bracket.event.isActive,
      },
      category: {
        id: bracket.category.id,
        eventId: bracket.category.eventId,
        name: bracket.category.name,
        slug: bracket.category.slug,
        description: bracket.category.description,
        rules: bracket.category.rules,
        minAge: bracket.category.minAge,
        maxAge: bracket.category.maxAge,
        level: bracket.category.level,
        isTeam: bracket.category.isTeam,
        isActive: bracket.category.isActive,
      },
      battles: bracket.battles.map((battle) =>
        this.mapBattleToResponse(battle),
      ),
    };
  }

  async configureJudgePanel(
    battleId: string,
    dto: ConfigureBattleJudgePanelDto,
  ) {
    const expectedCount = this.getJudgePanelSizeCount(dto.panelSize);

    if (dto.judgeAssignmentIds.length !== expectedCount) {
      throw new BadRequestException(
        `O painel ${dto.panelSize} exige exatamente ${expectedCount} atribuições de juízes.`,
      );
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const battle = await tx.battle.findFirst({
            where: {
              id: battleId,
              isActive: true,
            },
            include: {
              bracket: {
                select: {
                  eventId: true,
                  categoryId: true,
                },
              },
              judgePanel: true,
              rounds: {
                where: { isActive: true },
                select: {
                  judgeScorecards: {
                    where: { isActive: true },
                    select: { id: true },
                    take: 1,
                  },
                },
              },
            },
          });

          if (!battle) {
            throw new NotFoundException('Batalha não encontrada ou inativa.');
          }

          if (battle.status !== BattleStatus.PENDING) {
            throw new ConflictException(
              'O painel de juízes só pode ser configurado enquanto a batalha estiver PENDING.',
            );
          }

          const hasScorecards = battle.rounds.some(
            (round) => round.judgeScorecards.length > 0,
          );

          if (hasScorecards) {
            throw new ConflictException(
              'Não é possível alterar o painel porque já existem scorecards nesta batalha.',
            );
          }

          const assignments = await tx.judgeAssignment.findMany({
            where: {
              id: { in: dto.judgeAssignmentIds },
              categoryId: battle.bracket.categoryId,
              isActive: true,
              eventStaff: {
                is: {
                  eventId: battle.bracket.eventId,
                  role: 'JUDGE',
                  isActive: true,
                  staffMember: {
                    is: { isActive: true },
                  },
                },
              },
            },
            select: { id: true },
          });

          if (assignments.length !== expectedCount) {
            throw new BadRequestException(
              'Uma ou mais atribuições são inválidas, estão inativas ou não pertencem à categoria e ao evento desta batalha.',
            );
          }

          await tx.battleJudge.deleteMany({
            where: { battleId: battle.id },
          });

          await tx.battleJudge.createMany({
            data: dto.judgeAssignmentIds.map((judgeAssignmentId) => ({
              battleId: battle.id,
              judgeAssignmentId,
            })),
          });

          await tx.battle.update({
            where: { id: battle.id },
            data: { judgePanelSize: dto.panelSize },
          });

          const updatedBattle = await tx.battle.findUniqueOrThrow({
            where: { id: battle.id },
            include: {
              judgePanel: {
                orderBy: { createdAt: 'asc' },
                include: {
                  judgeAssignment: {
                    include: {
                      eventStaff: {
                        include: { staffMember: true },
                      },
                    },
                  },
                },
              },
            },
          });

          return {
            battleId: updatedBattle.id,
            status: updatedBattle.status,
            panelSize: updatedBattle.judgePanelSize,
            expectedJudges: expectedCount,
            configuredJudges: updatedBattle.judgePanel.length,
            isComplete: updatedBattle.judgePanel.length === expectedCount,
            judges: updatedBattle.judgePanel.map((item) => ({
              id: item.id,
              judgeAssignmentId: item.judgeAssignmentId,
              staffMemberId: item.judgeAssignment.eventStaff.staffMemberId,
              name: item.judgeAssignment.eventStaff.staffMember.name,
              stageName: item.judgeAssignment.eventStaff.staffMember.stageName,
              role: item.judgeAssignment.eventStaff.role,
            })),
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Conflito ao configurar o painel. A batalha foi modificada simultaneamente. Tente novamente.',
        );
      }

      throw error;
    }
  }

  async findJudgePanel(battleId: string, user: AuthenticatedUser) {
    const battle = await this.prisma.battle.findFirst({
      where: {
        id: battleId,
        isActive: true,
      },
      include: {
        bracket: {
          select: {
            eventId: true,
            categoryId: true,
          },
        },
        judgePanel: {
          orderBy: { createdAt: 'asc' },
          include: {
            judgeAssignment: {
              include: {
                eventStaff: {
                  include: { staffMember: true },
                },
              },
            },
          },
        },
      },
    });

    if (!battle) {
      throw new NotFoundException('Batalha não encontrada ou inativa.');
    }

    if (!this.eventAuthorizationService.isAdmin(user)) {
      if (user.roles.includes('ORGANIZER')) {
        const hasPermission =
          await this.eventAuthorizationService.hasPermissions(
            user,
            battle.bracket.eventId,
            [EventPermission.BRACKET_READ],
          );

        if (!hasPermission) {
          throw new ForbiddenException(
            'Você não possui permissão para consultar este painel.',
          );
        }
      } else if (user.roles.includes('JUDGE')) {
        const judgeAssignment = await this.prisma.battleJudge.findFirst({
          where: {
            battleId: battle.id,
            judgeAssignment: {
              isActive: true,
              eventStaff: {
                eventId: battle.bracket.eventId,
                role: 'JUDGE',
                isActive: true,
                staffMember: {
                  userId: user.id,
                  isActive: true,
                },
              },
            },
          },
          select: { id: true },
        });

        if (!judgeAssignment) {
          throw new ForbiddenException(
            'Você não está designado para o painel desta batalha.',
          );
        }
      } else {
        throw new ForbiddenException(
          'Você não possui permissão para consultar este painel.',
        );
      }
    }

    const expectedJudges = battle.judgePanelSize
      ? this.getJudgePanelSizeCount(battle.judgePanelSize)
      : null;

    return {
      battleId: battle.id,
      status: battle.status,
      panelSize: battle.judgePanelSize,
      expectedJudges,
      configuredJudges: battle.judgePanel.length,
      isComplete:
        expectedJudges !== null && battle.judgePanel.length === expectedJudges,
      judges: battle.judgePanel.map((item) => ({
        id: item.id,
        judgeAssignmentId: item.judgeAssignmentId,
        staffMemberId: item.judgeAssignment.eventStaff.staffMemberId,
        name: item.judgeAssignment.eventStaff.staffMember.name,
        stageName: item.judgeAssignment.eventStaff.staffMember.stageName,
        role: item.judgeAssignment.eventStaff.role,
      })),
    };
  }

  async updateBattleStatus(battleId: string, newStatus: BattleStatus) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const battle = await tx.battle.findFirst({
            where: {
              id: battleId,
              isActive: true,
            },
            include: {
              competitors: {
                where: { isActive: true },
              },
              judgePanel: {
                include: {
                  judgeAssignment: {
                    include: {
                      eventStaff: {
                        include: { staffMember: true },
                      },
                    },
                  },
                },
              },
            },
          });

          if (!battle) {
            throw new NotFoundException('Batalha não encontrada ou inativa.');
          }

          const allowedTransitions: Record<BattleStatus, BattleStatus[]> = {
            [BattleStatus.PENDING]: [BattleStatus.ONGOING],
            [BattleStatus.ONGOING]: [BattleStatus.FINISHED],
            [BattleStatus.FINISHED]: [],
          };

          if (!allowedTransitions[battle.status].includes(newStatus)) {
            throw new BadRequestException(
              `Transição de status não permitida: ${battle.status} → ${newStatus}.`,
            );
          }

          if (newStatus === BattleStatus.ONGOING) {
            if (battle.competitors.length !== 2) {
              throw new BadRequestException(
                'A batalha precisa possuir exatamente dois competidores ativos antes de iniciar.',
              );
            }

            const redCompetitors = battle.competitors.filter(
              (competitor) => competitor.side === BattleSide.RED,
            );

            const blueCompetitors = battle.competitors.filter(
              (competitor) => competitor.side === BattleSide.BLUE,
            );

            if (redCompetitors.length !== 1 || blueCompetitors.length !== 1) {
              throw new BadRequestException(
                'A batalha precisa possuir exatamente um competidor RED e um BLUE.',
              );
            }

            const existingBattleResult = await tx.battleResult.findUnique({
              where: {
                battleId: battle.id,
              },
            });

            if (existingBattleResult) {
              throw new ConflictException(
                'A batalha já possui resultado oficial. Não é possível iniciá-la novamente.',
              );
            }

            const rounds = await tx.round.findMany({
              where: {
                battleId: battle.id,
              },
              select: {
                id: true,
                isActive: true,
                status: true,
              },
            });

            const activeRounds = rounds.filter((round) => round.isActive);

            if (
              rounds.length !== activeRounds.length ||
              ![1, 3, 5, 7].includes(activeRounds.length)
            ) {
              throw new BadRequestException(
                'Configure 1, 3, 5 ou 7 rounds ativos antes de iniciar a batalha. Não pode haver rounds inativos na configuração inicial.',
              );
            }

            if (
              activeRounds.some((round) => round.status !== RoundStatus.PENDING)
            ) {
              throw new BadRequestException(
                'Todos os rounds devem estar pendentes antes do início da batalha.',
              );
            }

            if (!battle.judgePanelSize) {
              throw new BadRequestException(
                'Configure o tamanho do painel de juízes antes de iniciar a batalha.',
              );
            }

            const expectedCount = this.getJudgePanelSizeCount(
              battle.judgePanelSize,
            );

            if (battle.judgePanel.length !== expectedCount) {
              throw new BadRequestException(
                `O painel de juízes está incompleto. Esperado: ${expectedCount}. Configurado: ${battle.judgePanel.length}.`,
              );
            }

            const judgeAssignmentIds = battle.judgePanel.map(
              (item) => item.judgeAssignmentId,
            );

            if (new Set(judgeAssignmentIds).size !== battle.judgePanel.length) {
              throw new ConflictException(
                'O painel possui atribuições de juízes duplicadas.',
              );
            }

            const hasInvalidJudge = battle.judgePanel.some((item) => {
              const assignment = item.judgeAssignment;
              const eventStaff = assignment.eventStaff;
              const staffMember = eventStaff.staffMember;

              return (
                !assignment.isActive ||
                !eventStaff.isActive ||
                eventStaff.role !== 'JUDGE' ||
                !staffMember.isActive
              );
            });

            if (hasInvalidJudge) {
              throw new BadRequestException(
                'O painel contém juiz, atribuição ou vínculo de equipe inativo. Revise o painel antes de iniciar a batalha.',
              );
            }
          }

          if (newStatus === BattleStatus.FINISHED) {
            const allRounds = await tx.round.findMany({
              where: {
                battleId: battle.id,
              },
              select: {
                id: true,
                status: true,
                isActive: true,
                result: {
                  select: {
                    redVotes: true,
                    blueVotes: true,
                    winnerCompetitor: {
                      select: {
                        id: true,
                        battleId: true,
                        side: true,
                        isActive: true,
                      },
                    },
                  },
                },
              },
            });

            const configuredRounds = allRounds.length;

            if (![1, 3, 5, 7].includes(configuredRounds)) {
              throw new ConflictException(
                'A batalha possui uma quantidade original de rounds inválida.',
              );
            }

            const activeRounds = allRounds.filter((round) => round.isActive);

            const inactiveRounds = allRounds.filter((round) => !round.isActive);

            if (activeRounds.length === 0) {
              throw new BadRequestException(
                'Não é possível finalizar uma batalha sem rounds ativos.',
              );
            }

            if (
              inactiveRounds.some(
                (round) => round.status !== RoundStatus.PENDING,
              )
            ) {
              throw new ConflictException(
                'Existem rounds inativos com status incompatível. Revise a configuração da batalha.',
              );
            }

            if (
              activeRounds.some(
                (round) => round.status !== RoundStatus.FINISHED,
              )
            ) {
              throw new BadRequestException(
                'Não é possível finalizar a batalha enquanto existirem rounds não finalizados.',
              );
            }

            if (battle.competitors.length !== 2) {
              throw new ConflictException(
                'A batalha precisa possuir exatamente dois competidores ativos para ser finalizada.',
              );
            }

            const redCompetitors = battle.competitors.filter(
              (competitor) => competitor.side === BattleSide.RED,
            );

            const blueCompetitors = battle.competitors.filter(
              (competitor) => competitor.side === BattleSide.BLUE,
            );

            if (redCompetitors.length !== 1 || blueCompetitors.length !== 1) {
              throw new ConflictException(
                'A batalha precisa possuir exatamente um competidor RED e um BLUE.',
              );
            }

            if (!battle.judgePanelSize) {
              throw new ConflictException(
                'A batalha não possui tamanho de painel configurado.',
              );
            }

            const expectedVotes = this.getJudgePanelSizeCount(
              battle.judgePanelSize,
            );

            let redRoundsWon = 0;
            let blueRoundsWon = 0;

            for (const item of activeRounds) {
              if (!item.result) {
                throw new ConflictException(
                  `O round ${item.id} está finalizado sem resultado oficial.`,
                );
              }

              const result = item.result;
              const winner = result.winnerCompetitor;

              if (winner.battleId !== battle.id || !winner.isActive) {
                throw new ConflictException(
                  'Existe um resultado com vencedor inválido para esta batalha.',
                );
              }

              if (
                result.redVotes < 0 ||
                result.blueVotes < 0 ||
                result.redVotes === result.blueVotes
              ) {
                throw new ConflictException(
                  'Existe um resultado de round com votação inválida.',
                );
              }

              if (result.redVotes + result.blueVotes !== expectedVotes) {
                throw new ConflictException(
                  'A quantidade de votos de um round diverge do painel configurado.',
                );
              }

              const expectedSide =
                result.redVotes > result.blueVotes
                  ? BattleSide.RED
                  : BattleSide.BLUE;

              if (winner.side !== expectedSide) {
                throw new ConflictException(
                  'O vencedor de um round diverge da votação registrada.',
                );
              }

              if (
                (winner.side === BattleSide.RED &&
                  winner.id !== redCompetitors[0].id) ||
                (winner.side === BattleSide.BLUE &&
                  winner.id !== blueCompetitors[0].id)
              ) {
                throw new ConflictException(
                  'O vencedor de um round não corresponde ao competidor ativo daquele lado.',
                );
              }

              if (winner.side === BattleSide.RED) {
                redRoundsWon++;
              } else {
                blueRoundsWon++;
              }
            }

            const requiredWins = Math.floor(configuredRounds / 2) + 1;

            const redReachedMajority = redRoundsWon >= requiredWins;

            const blueReachedMajority = blueRoundsWon >= requiredWins;

            if (redReachedMajority === blueReachedMajority) {
              throw new ConflictException(
                'Não foi possível determinar um vencedor válido por maioria dos rounds.',
              );
            }

            const expectedWinnerSide = redReachedMajority
              ? BattleSide.RED
              : BattleSide.BLUE;

            const expectedWinner =
              expectedWinnerSide === BattleSide.RED
                ? redCompetitors[0]
                : blueCompetitors[0];

            const battleResult = await tx.battleResult.findUnique({
              where: {
                battleId: battle.id,
              },
              include: {
                winnerCompetitor: true,
              },
            });

            if (!battleResult) {
              throw new BadRequestException(
                'Não é possível finalizar a batalha sem um resultado oficial consolidado.',
              );
            }

            const resultIsConsistent =
              battleResult.winnerCompetitorId === expectedWinner.id &&
              battleResult.winnerCompetitor.battleId === battle.id &&
              battleResult.winnerCompetitor.isActive &&
              battleResult.winnerCompetitor.side === expectedWinnerSide &&
              battleResult.redRoundsWon === redRoundsWon &&
              battleResult.blueRoundsWon === blueRoundsWon;

            if (!resultIsConsistent) {
              throw new ConflictException(
                'O resultado oficial da batalha diverge dos resultados dos rounds.',
              );
            }
          }

          return tx.battle.update({
            where: { id: battle.id },
            data: { status: newStatus },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Conflito ao atualizar a batalha. Ela foi modificada simultaneamente. Tente novamente.',
        );
      }

      throw error;
    }
  }

  async createRounds(
    battleId: string,
    quantity: number,
  ): Promise<RoundResponseDto[]> {
    if (![1, 3, 5, 7].includes(quantity)) {
      throw new BadRequestException(
        'A quantidade total de rounds deve ser 1, 3, 5 ou 7.',
      );
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const battle = await tx.battle.findFirst({
            where: {
              id: battleId,
              isActive: true,
            },
          });

          if (!battle) {
            throw new NotFoundException('Batalha não encontrada ou inativa.');
          }

          if (battle.status !== BattleStatus.PENDING) {
            throw new BadRequestException(
              'Só é possível configurar rounds para uma batalha com status PENDING.',
            );
          }

          const existingRounds = await tx.round.findMany({
            where: {
              battleId,
            },
            orderBy: {
              order: 'asc',
            },
          });

          if (existingRounds.length > quantity) {
            throw new ConflictException(
              'A quantidade solicitada é menor que a quantidade de rounds já cadastrados.',
            );
          }

          const hasInvalidExistingRound = existingRounds.some(
            (round, index) =>
              round.order !== index + 1 ||
              !round.isActive ||
              round.status !== RoundStatus.PENDING,
          );

          if (hasInvalidExistingRound) {
            throw new ConflictException(
              'Existem rounds inativos, iniciados ou com sequência inconsistente. Não é possível completar a configuração.',
            );
          }

          const missingRounds = Array.from(
            {
              length: quantity - existingRounds.length,
            },
            (_, index) => ({
              battleId,
              order: existingRounds.length + index + 1,
              status: RoundStatus.PENDING,
              isActive: true,
            }),
          );

          if (missingRounds.length > 0) {
            await tx.round.createMany({
              data: missingRounds,
            });
          }

          const rounds = await tx.round.findMany({
            where: {
              battleId,
              isActive: true,
            },
            orderBy: {
              order: 'asc',
            },
          });

          return rounds.map((round) => this.mapRoundToResponse(round));
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Conflito ao configurar os rounds. A batalha foi modificada simultaneamente. Tente novamente.',
        );
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Conflito ao criar rounds. Verifique a configuração atual da batalha.',
        );
      }

      throw error;
    }
  }

  async findRoundsByBattle(battleId: string): Promise<RoundResponseDto[]> {
    const battle = await this.prisma.battle.findFirst({
      where: {
        id: battleId,
        isActive: true,
      },
    });

    if (!battle) {
      throw new NotFoundException('Batalha não encontrada ou inativa.');
    }

    const rounds = await this.prisma.round.findMany({
      where: {
        battleId,
        isActive: true,
      },
      orderBy: { order: 'asc' },
    });

    return rounds.map((round) => this.mapRoundToResponse(round));
  }

  async updateRoundStatus(
    roundId: string,
    newStatus: RoundStatus,
  ): Promise<RoundResponseDto> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const round = await tx.round.findFirst({
            where: {
              id: roundId,
              isActive: true,
            },
            include: {
              battle: true,
            },
          });

          if (!round) {
            throw new NotFoundException('Round não encontrado ou inativo.');
          }

          const allowedTransitions: Record<RoundStatus, RoundStatus[]> = {
            [RoundStatus.PENDING]: [RoundStatus.ONGOING],
            [RoundStatus.ONGOING]: [RoundStatus.FINISHED],
            [RoundStatus.FINISHED]: [],
          };

          if (!allowedTransitions[round.status].includes(newStatus)) {
            throw new BadRequestException(
              `Transição de status não permitida: ${round.status} → ${newStatus}.`,
            );
          }

          if (
            newStatus === RoundStatus.ONGOING &&
            round.battle.status !== BattleStatus.ONGOING
          ) {
            throw new BadRequestException(
              'Não é possível iniciar um round quando a batalha não está em andamento.',
            );
          }

          if (newStatus === RoundStatus.ONGOING) {
            const existingBattleResult = await tx.battleResult.findUnique({
              where: {
                battleId: round.battleId,
              },
            });

            const ongoingRound = await tx.round.findFirst({
              where: {
                battleId: round.battleId,
                isActive: true,
                status: RoundStatus.ONGOING,
                id: {
                  not: round.id,
                },
              },
            });

            if (ongoingRound) {
              throw new ConflictException(
                'Já existe outro round em andamento nesta batalha. Finalize-o antes de iniciar um novo.',
              );
            }

            if (existingBattleResult) {
              throw new ConflictException(
                'A batalha já possui resultado oficial consolidado. Não é possível iniciar outro round.',
              );
            }
          }

          if (newStatus === RoundStatus.ONGOING && round.order > 1) {
            const previousRound = await tx.round.findFirst({
              where: {
                battleId: round.battleId,
                order: round.order - 1,
                isActive: true,
              },
            });

            if (
              !previousRound ||
              previousRound.status !== RoundStatus.FINISHED
            ) {
              throw new BadRequestException(
                'O round anterior deve estar finalizado antes de iniciar este round.',
              );
            }
          }

          if (newStatus === RoundStatus.FINISHED) {
            const roundResult = await tx.roundResult.findUnique({
              where: {
                roundId: round.id,
              },
              include: {
                winnerCompetitor: true,
              },
            });

            if (!roundResult) {
              throw new BadRequestException(
                'Não é possível finalizar o round sem um resultado oficial consolidado. Aguarde o envio dos votos de todos os juízes do painel.',
              );
            }

            if (
              roundResult.winnerCompetitor.battleId !== round.battleId ||
              !roundResult.winnerCompetitor.isActive
            ) {
              throw new ConflictException(
                'O vencedor registrado não pertence à batalha ou está inativo.',
              );
            }

            if (
              roundResult.redVotes < 0 ||
              roundResult.blueVotes < 0 ||
              roundResult.redVotes === roundResult.blueVotes
            ) {
              throw new ConflictException(
                'O resultado do round possui uma votação inválida.',
              );
            }

            const expectedPanelSize = round.battle.judgePanelSize;

            if (!expectedPanelSize) {
              throw new ConflictException(
                'A batalha não possui tamanho de painel configurado.',
              );
            }

            const expectedVotes =
              this.getJudgePanelSizeCount(expectedPanelSize);

            if (
              roundResult.redVotes + roundResult.blueVotes !==
              expectedVotes
            ) {
              throw new ConflictException(
                'A quantidade de votos do resultado diverge do tamanho configurado do painel.',
              );
            }

            const expectedWinnerSide =
              roundResult.redVotes > roundResult.blueVotes
                ? BattleSide.RED
                : BattleSide.BLUE;

            if (roundResult.winnerCompetitor.side !== expectedWinnerSide) {
              throw new ConflictException(
                'O vencedor registrado diverge da maioria dos votos.',
              );
            }
          }

          const updatedRound = await tx.round.update({
            where: {
              id: round.id,
            },
            data: {
              status: newStatus,
            },
          });

          if (newStatus === RoundStatus.FINISHED) {
            const rounds = await tx.round.findMany({
              where: {
                battleId: round.battleId,
                isActive: true,
              },
              orderBy: {
                order: 'asc',
              },
              include: {
                result: {
                  include: {
                    winnerCompetitor: true,
                  },
                },
              },
            });

            const totalRounds = rounds.length;
            const requiredWins = Math.floor(totalRounds / 2) + 1;

            if (![1, 3, 5, 7].includes(totalRounds)) {
              throw new ConflictException(
                'A batalha possui uma quantidade inválida de rounds ativos.',
              );
            }

            let redRoundsWon = 0;
            let blueRoundsWon = 0;

            for (const item of rounds) {
              if (item.status !== RoundStatus.FINISHED) {
                continue;
              }

              if (!item.result) {
                throw new ConflictException(
                  `O round ${item.order} está finalizado sem resultado oficial.`,
                );
              }

              const result = item.result;
              const winnerCompetitor = result.winnerCompetitor;

              if (
                winnerCompetitor.battleId !== round.battleId ||
                !winnerCompetitor.isActive
              ) {
                throw new ConflictException(
                  `O vencedor do round ${item.order} não pertence à batalha ou está inativo.`,
                );
              }

              if (
                result.redVotes < 0 ||
                result.blueVotes < 0 ||
                result.redVotes === result.blueVotes
              ) {
                throw new ConflictException(
                  `O resultado do round ${item.order} possui votação inválida.`,
                );
              }

              if (!round.battle.judgePanelSize) {
                throw new ConflictException(
                  'A batalha não possui tamanho de painel configurado.',
                );
              }

              const expectedVotes = this.getJudgePanelSizeCount(
                round.battle.judgePanelSize,
              );

              if (result.redVotes + result.blueVotes !== expectedVotes) {
                throw new ConflictException(
                  `O round ${item.order} possui quantidade de votos incompatível com o painel.`,
                );
              }

              const expectedSide =
                result.redVotes > result.blueVotes
                  ? BattleSide.RED
                  : BattleSide.BLUE;

              if (winnerCompetitor.side !== expectedSide) {
                throw new ConflictException(
                  `O vencedor do round ${item.order} diverge da votação.`,
                );
              }

              if (winnerCompetitor.side === BattleSide.RED) {
                redRoundsWon++;
              } else {
                blueRoundsWon++;
              }
            }

            const redReachedMajority = redRoundsWon >= requiredWins;
            const blueReachedMajority = blueRoundsWon >= requiredWins;

            if (redReachedMajority && blueReachedMajority) {
              throw new ConflictException(
                'Os dois competidores atingiram a maioria simultaneamente. Revise os resultados dos rounds.',
              );
            }

            if (redReachedMajority || blueReachedMajority) {
              const ongoingRound = rounds.find(
                (item) =>
                  item.id !== round.id && item.status === RoundStatus.ONGOING,
              );

              if (ongoingRound) {
                throw new ConflictException(
                  'Existe outro round em andamento. Não é possível consolidar a batalha.',
                );
              }

              const activeCompetitors = await tx.battleCompetitor.findMany({
                where: {
                  battleId: round.battleId,
                  isActive: true,
                },
              });

              const redCompetitors = activeCompetitors.filter(
                (competitor) => competitor.side === BattleSide.RED,
              );

              const blueCompetitors = activeCompetitors.filter(
                (competitor) => competitor.side === BattleSide.BLUE,
              );

              if (
                activeCompetitors.length !== 2 ||
                redCompetitors.length !== 1 ||
                blueCompetitors.length !== 1
              ) {
                throw new ConflictException(
                  'A batalha precisa possuir exatamente dois competidores ativos: um RED e um BLUE.',
                );
              }

              const winnerSide = redReachedMajority
                ? BattleSide.RED
                : BattleSide.BLUE;

              const winnerCompetitor = await tx.battleCompetitor.findFirst({
                where: {
                  battleId: round.battleId,
                  side: winnerSide,
                  isActive: true,
                },
              });

              if (!winnerCompetitor) {
                throw new ConflictException(
                  'Não foi possível identificar o vencedor da batalha.',
                );
              }

              const existingBattleResult = await tx.battleResult.findUnique({
                where: {
                  battleId: round.battleId,
                },
              });

              if (existingBattleResult) {
                const resultIsConsistent =
                  existingBattleResult.winnerCompetitorId ===
                    winnerCompetitor.id &&
                  existingBattleResult.redRoundsWon === redRoundsWon &&
                  existingBattleResult.blueRoundsWon === blueRoundsWon;

                if (!resultIsConsistent) {
                  throw new ConflictException(
                    'O resultado oficial da batalha diverge dos resultados dos rounds.',
                  );
                }
              } else {
                await tx.battleResult.create({
                  data: {
                    battleId: round.battleId,
                    winnerCompetitorId: winnerCompetitor.id,
                    redRoundsWon,
                    blueRoundsWon,
                  },
                });
              }

              // Desativa os rounds que não serão mais necessários.
              await tx.round.updateMany({
                where: {
                  battleId: round.battleId,
                  isActive: true,
                  status: RoundStatus.PENDING,
                },
                data: {
                  isActive: false,
                },
              });
            } else {
              const allRoundsFinished = rounds.every(
                (item) => item.status === RoundStatus.FINISHED,
              );

              if (allRoundsFinished) {
                throw new ConflictException(
                  'Todos os rounds foram finalizados sem que um competidor alcançasse a maioria. Revise os resultados.',
                );
              }
            }
          }

          return this.mapRoundToResponse(updatedRound);
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Conflito ao atualizar o round. Ele foi modificado simultaneamente. Tente novamente.',
        );
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Já existe um round ou resultado criado por outra operação simultânea.',
        );
      }

      throw error;
    }
  }

  private mapRoundToResponse(round: {
    id: string;
    battleId: string;
    order: number;
    status: RoundStatus;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): RoundResponseDto {
    return {
      id: round.id,
      battleId: round.battleId,
      order: round.order,
      status: round.status,
      isActive: round.isActive,
      createdAt: round.createdAt,
      updatedAt: round.updatedAt,
    };
  }

  private mapBattleToResponse<
    T extends {
      id: string;
      bracketId: string;
      phase: BattlePhase;
      order: number;
      status: BattleStatus;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
      competitors: Array<{
        id: string;
        eventParticipantId: string;
        side: BattleSide;
        isActive: boolean;
        eventParticipant: {
          athleteId: string;
          crewId: string | null;
          athlete: {
            name: string;
            stageName: string | null;
          };
          crew: {
            name: string;
          } | null;
        };
      }>;
    },
  >(battle: T) {
    return {
      id: battle.id,
      bracketId: battle.bracketId,
      phase: battle.phase,
      order: battle.order,
      status: battle.status,
      isActive: battle.isActive,
      competitors: battle.competitors.map((competitor) => ({
        id: competitor.id,
        eventParticipantId: competitor.eventParticipantId,
        side: competitor.side,
        athleteId: competitor.eventParticipant.athleteId,
        athleteName: competitor.eventParticipant.athlete.name,
        athleteStageName: competitor.eventParticipant.athlete.stageName,
        crewId: competitor.eventParticipant.crewId,
        crewName: competitor.eventParticipant.crew?.name ?? null,
        isActive: competitor.isActive,
      })),
      createdAt: battle.createdAt,
      updatedAt: battle.updatedAt,
    };
  }
}
