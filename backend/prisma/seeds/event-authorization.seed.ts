import {
  EventMembershipRole,
  MembershipStatus,
  OrganizerLevel,
  PrismaClient,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const EVENT_SLUG = 'triad-mock-event';

const TEST_USERS = [
  {
    email: 'owner.test@triad.local',
    displayName: 'Owner Test',
    password: 'TriadOwner@2026',
    role: EventMembershipRole.ORGANIZER,
    organizerLevel: OrganizerLevel.OWNER,
  },
  {
    email: 'collaborator.test@triad.local',
    displayName: 'Collaborator Test',
    password: 'TriadCollaborator@2026',
    role: EventMembershipRole.ORGANIZER,
    organizerLevel: OrganizerLevel.COLLABORATOR,
  },
];

async function main() {
  const event = await prisma.event.findUnique({
    where: { slug: EVENT_SLUG },
    select: { id: true, name: true },
  });

  if (!event) {
    throw new Error(`Evento não encontrado: ${EVENT_SLUG}`);
  }

  for (const testUser of TEST_USERS) {
    const existingUser = await prisma.user.findUnique({
      where: { email: testUser.email },
      include: { roles: true },
    });

    // Estas contas devem ter somente permissões contextuais.
    if (existingUser?.roles.length) {
      throw new Error(
        `${testUser.email} possui papéis globais. ` +
          'Revise a conta antes de continuar.',
      );
    }

    const passwordHash = await bcrypt.hash(testUser.password, 10);

    const user = await prisma.user.upsert({
      where: { email: testUser.email },
      update: {
        displayName: testUser.displayName,
        isActive: true,
      },
      create: {
        email: testUser.email,
        displayName: testUser.displayName,
        password: passwordHash,
        isActive: true,
      },
    });

    await prisma.eventMembership.upsert({
      where: {
        userId_eventId: {
          userId: user.id,
          eventId: event.id,
        },
      },
      update: {
        role: testUser.role,
        organizerLevel: testUser.organizerLevel,
        status: MembershipStatus.ACTIVE,
      },
      create: {
        userId: user.id,
        eventId: event.id,
        role: testUser.role,
        organizerLevel: testUser.organizerLevel,
        status: MembershipStatus.ACTIVE,
      },
    });

    console.log(
      `Usuário: ${user.email} | ` +
        `Membership: ${testUser.organizerLevel} | ACTIVE`,
    );
  }

  console.log('Seed de autorização concluído.');
  console.log('Evento:', event.name);
}

main()
  .catch((error) => {
    console.error('Erro no seed de autorização:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
