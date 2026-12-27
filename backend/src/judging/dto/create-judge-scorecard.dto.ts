import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID, ValidateNested, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateJudgeCriterionScoreDto } from './create-judge-criterion-score.dto';

export class CreateJudgeScorecardDto {
  @ApiProperty({
    description:
      'ID da configuração TRIAD publicada para a categoria da batalha.',
    example: '57325456-3679-4481-a470-2ff533a2668a',
  })
  @IsUUID('4')
  judgingConfigurationId!: string;

  @ApiProperty({
    description: 'Notas iniciais por competidor e critério.',
    type: [CreateJudgeCriterionScoreDto],
    example: [
      {
        battleCompetitorId: 'uuid-do-competidor-red',
        judgeCriterionId: '57325456-3679-4481-a470-2ff533a2668a',
        score: 8.5,
      },
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateJudgeCriterionScoreDto)
  criterionScores!: CreateJudgeCriterionScoreDto[];
}
