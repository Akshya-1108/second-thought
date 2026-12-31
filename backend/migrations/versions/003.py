"""Per-turn observations, confidence and revocable growth grants."""

import sqlalchemy as sa
from alembic import op

revision = "003"
down_revision = "002"


def upgrade():
    op.create_table(
        "growth_snapshots",
        sa.Column("reflection", sa.String(length=32), nullable=False),
        sa.Column("created", sa.BigInteger(), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("shared", sa.Boolean(), nullable=False),
        sa.Column("include_confidence", sa.Boolean(), nullable=False),
        sa.Column("preview_id", sa.String(length=32), nullable=True),
        sa.Column("preview_confidence", sa.Boolean(), nullable=True),
        sa.ForeignKeyConstraint(
            ["reflection"], ["reflection_sessions.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("reflection"),
    )
    op.create_table(
        "habit_observations",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("reflection", sa.String(length=32), nullable=False),
        sa.Column("turn_index", sa.Integer(), nullable=False),
        sa.Column("habit", sa.String(), nullable=False),
        sa.Column("verdict", sa.String(), nullable=False),
        sa.Column("sentence_index", sa.Integer(), nullable=True),
        sa.Column("disputed", sa.Boolean(), nullable=False),
        sa.Column("provider", sa.String(), nullable=False),
        sa.Column("model", sa.String(), nullable=False),
        sa.Column("rubric_version", sa.String(), nullable=False),
        sa.Column("prompt_version", sa.String(), nullable=False),
        sa.CheckConstraint(
            "(verdict='observed' AND sentence_index IS NOT NULL AND sentence_index>=0) OR (verdict!='observed' AND sentence_index IS NULL)"
        ),
        sa.CheckConstraint("habit IN ('assumption','steelman','evidence','premortem')"),
        sa.CheckConstraint("verdict IN ('observed','absent','unclear')"),
        sa.CheckConstraint("turn_index BETWEEN 0 AND 3"),
        sa.ForeignKeyConstraint(
            ["reflection"], ["reflection_sessions.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("reflection", "turn_index", "habit"),
    )
    op.create_index(
        op.f("ix_habit_observations_reflection"),
        "habit_observations",
        ["reflection"],
        unique=False,
    )
    op.add_column(
        "reflection_sessions",
        sa.Column(
            "initial_confidence",
            sa.SmallInteger(),
            sa.CheckConstraint("initial_confidence BETWEEN 0 AND 100"),
            nullable=True,
        ),
    )
    op.add_column(
        "reflection_sessions",
        sa.Column(
            "final_confidence",
            sa.SmallInteger(),
            sa.CheckConstraint("final_confidence BETWEEN 0 AND 100"),
            nullable=True,
        ),
    )
    op.add_column(
        "reflection_sessions", sa.Column("used_example", sa.Boolean(), nullable=True)
    )
    op.add_column("reflection_turns", sa.Column("tone", sa.String(), nullable=True))
    op.add_column(
        "reflection_turns", sa.Column("template_version", sa.String(), nullable=True)
    )


def downgrade():
    op.drop_column("reflection_turns", "template_version")
    op.drop_column("reflection_turns", "tone")
    op.drop_column("reflection_sessions", "used_example")
    op.drop_column("reflection_sessions", "final_confidence")
    op.drop_column("reflection_sessions", "initial_confidence")
    op.drop_index(
        op.f("ix_habit_observations_reflection"), table_name="habit_observations"
    )
    op.drop_table("habit_observations")
    op.drop_table("growth_snapshots")
