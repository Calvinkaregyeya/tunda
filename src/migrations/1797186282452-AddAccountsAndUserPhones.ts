import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAccountsAndUserPhones1797186282452 implements MigrationInterface {
    name = 'AddAccountsAndUserPhones1797186282452'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`uq_users_email\` ON \`users\``);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`email\` \`phone\` varchar(254) NOT NULL`);
        await queryRunner.query(`CREATE TABLE \`accounts\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(160) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`user_accounts\` (\`id\` varchar(36) NOT NULL, \`userId\` varchar(36) NOT NULL, \`accountId\` varchar(36) NOT NULL, \`role\` varchar(16) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`uq_user_accounts_user_account\` (\`userId\`, \`accountId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`shops\` ADD \`accountId\` varchar(36) NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`phone\``);
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`phone\` varchar(20) NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`uq_users_phone\` ON \`users\` (\`phone\`)`);
        await queryRunner.query(`ALTER TABLE \`shops\` ADD CONSTRAINT \`FK_18bcaf89d72036705e2a4ab3cab\` FOREIGN KEY (\`accountId\`) REFERENCES \`accounts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`user_accounts\` ADD CONSTRAINT \`FK_e16c43f353aa7596f375245440a\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`user_accounts\` ADD CONSTRAINT \`FK_db7c61f786161c531731ebc7d8f\` FOREIGN KEY (\`accountId\`) REFERENCES \`accounts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`user_accounts\` DROP FOREIGN KEY \`FK_db7c61f786161c531731ebc7d8f\``);
        await queryRunner.query(`ALTER TABLE \`user_accounts\` DROP FOREIGN KEY \`FK_e16c43f353aa7596f375245440a\``);
        await queryRunner.query(`ALTER TABLE \`shops\` DROP FOREIGN KEY \`FK_18bcaf89d72036705e2a4ab3cab\``);
        await queryRunner.query(`DROP INDEX \`uq_users_phone\` ON \`users\``);
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`phone\``);
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`phone\` varchar(254) NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`shops\` DROP COLUMN \`accountId\``);
        await queryRunner.query(`DROP INDEX \`uq_user_accounts_user_account\` ON \`user_accounts\``);
        await queryRunner.query(`DROP TABLE \`user_accounts\``);
        await queryRunner.query(`DROP TABLE \`accounts\``);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`phone\` \`email\` varchar(254) NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`uq_users_email\` ON \`users\` (\`email\`)`);
    }

}
