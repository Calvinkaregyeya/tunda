import { Column } from 'typeorm';

// A column holding another row's id. Matches the varchar(36) TypeORM uses for
// generated UUID primary keys, so foreign keys line up exactly.
export const UuidColumn = () => Column({ type: 'varchar', length: 36 });
