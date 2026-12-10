import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateLedgerEntries1796939272841 implements MigrationInterface {
    name = 'CreateLedgerEntries1796939272841'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`ledger_entries\` (\`id\` varchar(36) NOT NULL, \`shopId\` varchar(36) NOT NULL, \`source\` varchar(16) NOT NULL, \`sourceId\` varchar(36) NOT NULL, \`amount\` decimal(18,2) NOT NULL, \`description\` varchar(255) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`idx_ledger_entries_shop_created\` (\`shopId\`, \`createdAt\`), UNIQUE INDEX \`uq_ledger_entries_source\` (\`source\`, \`sourceId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`ledger_entries\` ADD CONSTRAINT \`FK_9cad69d4e1e9b18ee5d8ebfadf5\` FOREIGN KEY (\`shopId\`) REFERENCES \`shops\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ledger_entries\` DROP FOREIGN KEY \`FK_9cad69d4e1e9b18ee5d8ebfadf5\``);
        await queryRunner.query(`DROP INDEX \`uq_ledger_entries_source\` ON \`ledger_entries\``);
        await queryRunner.query(`DROP INDEX \`idx_ledger_entries_shop_created\` ON \`ledger_entries\``);
        await queryRunner.query(`DROP TABLE \`ledger_entries\``);
    }

}
