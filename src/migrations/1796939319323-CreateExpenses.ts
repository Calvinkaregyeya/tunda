import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateExpenses1796939319323 implements MigrationInterface {
    name = 'CreateExpenses1796939319323'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`expenses\` (\`id\` varchar(36) NOT NULL, \`shopId\` varchar(36) NOT NULL, \`description\` varchar(160) NOT NULL, \`amount\` decimal(18,2) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`idx_expenses_shop_created\` (\`shopId\`, \`createdAt\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`expenses\` ADD CONSTRAINT \`FK_2411acac576fa1e666f0fc958fc\` FOREIGN KEY (\`shopId\`) REFERENCES \`shops\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`expenses\` DROP FOREIGN KEY \`FK_2411acac576fa1e666f0fc958fc\``);
        await queryRunner.query(`DROP INDEX \`idx_expenses_shop_created\` ON \`expenses\``);
        await queryRunner.query(`DROP TABLE \`expenses\``);
    }

}
