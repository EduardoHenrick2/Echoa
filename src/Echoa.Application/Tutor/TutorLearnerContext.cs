using Echoa.Domain.Learning;

namespace Echoa.Application.Tutor;

/// <summary>Small, non-identifying summary of the authenticated learner's own learning records.</summary>
public sealed record TutorLearnerContext(
    LearningSkill? FocusSkill,
    LearningSkill? RecurrentDifficulty,
    int RecentMissCount,
    int? DailyMinutesTarget,
    int? WeeklyActiveDaysTarget,
    int RepeatedlyRecalledVocabularyCount)
{
    public bool HasPersonalizableSignal => FocusSkill is not null
        || RecurrentDifficulty is not null && RecentMissCount >= 2
        || DailyMinutesTarget is not null && WeeklyActiveDaysTarget is not null
        || RepeatedlyRecalledVocabularyCount > 0;
}
