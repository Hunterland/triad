import { Module } from '@nestjs/common';
import { BracketsController } from './brackets.controller';
import { BracketsService } from './brackets.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthorizationModule } from '../authorization/authorization.module';

@Module({
  imports: [AuthorizationModule],
  controllers: [BracketsController],
  providers: [BracketsService, PrismaService],
})
export class BracketsModule {}
