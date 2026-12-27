import { ApiProperty } from '@nestjs/swagger';
import { JudgePanelSize } from '@prisma/client';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsUUID,
} from 'class-validator';

export class ConfigureBattleJudgePanelDto {
  @ApiProperty({
    enum: JudgePanelSize,
    enumName: 'JudgePanelSize',
    example: JudgePanelSize.FIVE,
    description: 'Quantidade de juízes no painel da batalha.',
  })
  @IsEnum(JudgePanelSize)
  panelSize!: JudgePanelSize;

  @ApiProperty({
    type: [String],
    example: [
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      '44444444-4444-4444-8444-444444444444',
      '55555555-5555-4555-8555-555555555555',
    ],
    description: 'IDs das atribuições de juiz selecionadas para a batalha.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  judgeAssignmentIds!: string[];
}
