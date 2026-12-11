import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'judge.unassigned@triad.local';
  const newPassword = 'TriadJudge@2026';

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
    },
  });

  if (!user) {
    throw new Error(`Usuário não encontrado: ${email}`);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: passwordHash,
    },
  });

  console.log('Senha redefinida com sucesso.');
  console.log(`Usuário: ${user.email}`);
  console.log(`Nova senha: ${newPassword}`);
}

main()
  .catch((error) => {
    console.error('Erro ao redefinir senha:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
