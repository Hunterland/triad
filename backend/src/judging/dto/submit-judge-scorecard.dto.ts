import { ApiProperty } from '@nestjs/swagger';
import { BattleSide } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class SubmitJudgeScorecardDto {
  @ApiProperty({
    enum: BattleSide,
    enumName: 'BattleSide',
    example: BattleSide.RED,
    description: 'Voto comparativo do juiz para o vencedor do round.',
  })
  @IsEnum(BattleSide)
  vote!: BattleSide;
}
